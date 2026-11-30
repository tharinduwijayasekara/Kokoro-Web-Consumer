const LoginService = {

    user: null,

    oratorSyncInProgress: false,
    lastOratorSyncAt: 0,
    SYNC_INTERVAL: 5 * 60 * 1000, // 5 minutes
    BOOK_UPLOAD_CHUNK_SIZE: 2 * 1000 * 1000, // Characters per upload request 1 mil approx 1 mb

    async checkAuth() {
        const orator = await StorageService.getOratorJson();
        const token = orator?.login_token;

        if (!token) {
            console.log("No login token found");

            return {
                isAuthenticated: false,
                isOffline: false,
                user: null,
            };
        }

        App.setStartupStatus("Connecting…");

        try {
            const healthResponse = await fetch(
                'https://api.orator-audio.com/api/healthcheck',
                {
                    method: 'GET',
                }
            );

            if (!healthResponse.ok) {
                throw new Error(`Health check failed with ${healthResponse.status}`);
            }
        } catch (e) {
            console.log("Remote service unavailable, entering offline mode", e);
            App.clearStartupStatus();

            return {
                isAuthenticated: false,
                isOffline: true,
                user: null,
            };
        }

        console.log("Remote service available, checking token validity");
        App.setStartupStatus("Checking your account…");

        try {
            const response = await fetch(
                'https://api.orator-audio.com/api/user',
                {
                    method: 'GET',
                    headers: {
                        Authorization: `Bearer ${token}`,
                    },
                }
            );

            if (!response.ok) {
                console.log("Token invalid");
                App.clearStartupStatus();

                return {
                    isAuthenticated: false,
                    isOffline: false,
                    user: null,
                };
            }

            const user = await response.json();

            console.log("Authenticated user", user);

            this.user = user;

            // Superuser replacements apply to other users. The server omits the list for the superuser.
            const superuserReplacements = user.speech_settings?.replacements_config_superuser;
            const replacements = Array.isArray(superuserReplacements) ? superuserReplacements : [];
            await StorageService.writeSuperuserReplacements(replacements);
            ReaderService.superuserReplacements = replacements;

            // Pulling the server copy (including on a fresh install) is handled by
            // checkForRemoteSessionUpdate, which runs after a successful auth check.

            return {
                isAuthenticated: true,
                isOffline: false,
                user,
            };

        } catch (e) {
            console.log("Auth check failed", e);
            App.clearStartupStatus();

            return {
                isAuthenticated: false,
                isOffline: false,
                user: null,
            };
        }
    },

    // Every upload stamps the server copy with lastSentToServerAt, and this device remembers the
    // value it last uploaded or pulled (StorageService.getLastSentToServerAt). If the server's value
    // differs, another device has uploaded since. Values are only compared for equality, so device
    // clocks don't matter. A server copy uploaded before this existed has no value and reads as 'none'.
    getRemoteVersion(remoteOratorJson) {
        return remoteOratorJson?.lastSentToServerAt ?? 'none';
    },

    // Parses "chapterIdx::paragraphIdx::percent". Returns null if it isn't a real position.
    parseProgress(progress) {
        if (typeof progress !== 'string') return null;
        const [chapterIdx, paragraphIdx] = progress.split('::').map(v => parseInt(v));
        if (isNaN(chapterIdx) || isNaN(paragraphIdx)) return null;
        return {chapterIdx, paragraphIdx};
    },

    // Returns whichever reading position is further into the book.
    furtherProgress(localProgress, remoteProgress) {
        const local = this.parseProgress(localProgress);
        const remote = this.parseProgress(remoteProgress);

        if (!local) return remoteProgress ?? localProgress;
        if (!remote) return localProgress;

        if (remote.chapterIdx !== local.chapterIdx) {
            return remote.chapterIdx > local.chapterIdx ? remoteProgress : localProgress;
        }
        return remote.paragraphIdx > local.paragraphIdx ? remoteProgress : localProgress;
    },

    // The server copy wins for everything except reading progress and timers, which are merged
    // book by book (further position, larger timer) so a pull can never move a book backwards.
    mergeRemoteOratorJson(localOratorJson, remoteOratorJson) {
        const merged = {
            ...localOratorJson,
            ...remoteOratorJson,
            login_token: localOratorJson.login_token,
            user: this.user ?? localOratorJson.user,
        };

        const localReading = localOratorJson.reading ?? {};
        const remoteReading = remoteOratorJson.reading ?? {};
        merged.reading = {};
        new Set([...Object.keys(localReading), ...Object.keys(remoteReading)]).forEach(bookId => {
            merged.reading[bookId] = this.furtherProgress(localReading[bookId], remoteReading[bookId]);
        });

        const localTimers = localOratorJson.timers ?? {};
        const remoteTimers = remoteOratorJson.timers ?? {};
        merged.timers = {};
        new Set([...Object.keys(localTimers), ...Object.keys(remoteTimers)]).forEach(bookId => {
            merged.timers[bookId] = Math.max(localTimers[bookId] ?? 0, remoteTimers[bookId] ?? 0);
        });

        // Per book, the later delete/re-import event wins.
        const localDeleted = localOratorJson.deletedBooks ?? {};
        const remoteDeleted = remoteOratorJson.deletedBooks ?? {};
        merged.deletedBooks = {};
        new Set([...Object.keys(localDeleted), ...Object.keys(remoteDeleted)]).forEach(bookId => {
            const local = localDeleted[bookId];
            const remote = remoteDeleted[bookId];
            merged.deletedBooks[bookId] = (remote?.at ?? 0) > (local?.at ?? 0) ? remote : local;
        });

        this.dropDeletedBooks(merged);

        // The version marker lives in its own key, never in the local orator json.
        delete merged.lastSentToServerAt;

        return merged;
    },

    // Merges the server copy into the current local copy and records the server version as synced.
    async pullRemoteOratorJson(remoteOratorJson) {
        const merged = this.mergeRemoteOratorJson(await StorageService.getOratorJson(), remoteOratorJson);
        await StorageService.writeOratorJson(merged, {skipSync: true});
        await StorageService.writeLastSentToServerAt(this.getRemoteVersion(remoteOratorJson));
        return merged;
    },

    // --- Book deletes across devices ---
    // orator.deletedBooks[bookId] = {deleted: true|false, at: timestamp}. Deleting a book writes
    // deleted: true; importing it again writes deleted: false at the book's importId. When devices
    // disagree, the later event wins (see mergeRemoteOratorJson).

    isBookDeleted(oratorJson, bookId) {
        return oratorJson.deletedBooks?.[bookId]?.deleted === true;
    },

    // Removes progress, timers and "currently reading" entries for deleted books.
    dropDeletedBooks(oratorJson) {
        Object.keys(oratorJson.deletedBooks ?? {}).forEach(bookId => {
            if (!this.isBookDeleted(oratorJson, bookId)) return;
            delete oratorJson.reading?.[bookId];
            delete oratorJson.timers?.[bookId];
        });

        oratorJson.currentlyReading = (oratorJson.currentlyReading ?? '')
            .split('///---///')
            .filter(bookId => bookId && !this.isBookDeleted(oratorJson, bookId))
            .join('///---///');
    },

    // Called when the user deletes a book (already removed from this device).
    async deleteBook(bookId) {
        // News is re-fetched daily and never uploaded, so it isn't tracked.
        if (bookId.startsWith('news/')) return;

        const orator = await StorageService.getOratorJson();
        orator.deletedBooks = orator.deletedBooks ?? {};
        orator.deletedBooks[bookId] = {deleted: true, at: Date.now()};
        this.dropDeletedBooks(orator);

        await StorageService.writeOratorJson(orator, {skipSync: true});

        // Not awaited, so the UI doesn't wait on the network. If either fails (e.g. offline), the
        // next startup's book sync deletes the server copy, and the next upload carries the record.
        this.deleteRemoteBooks([bookId]);
        this.updateUserOratorJson(await StorageService.getOratorJson(), {force: true});
    },

    // Called after importing books from files, before saving. Re-importing a deleted book clears
    // the delete, so it isn't removed again by this device or others.
    markBooksImported(oratorJson, books) {
        books.forEach(book => {
            if (!oratorJson.deletedBooks?.[book.id]) return;
            oratorJson.deletedBooks[book.id] = {deleted: false, at: book.importId ?? Date.now()};
        });
    },

    async deleteRemoteBooks(bookIds) {
        const token = (await StorageService.getOratorJson())?.login_token;
        if (!token || bookIds.length === 0) return false;

        try {
            const res = await fetch('https://api.orator-audio.com/api/books', {
                method: 'DELETE',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify({book_ids: bookIds})
            });

            if (!res.ok) console.log("Failed to delete remote books", res.status);
            return res.ok;
        } catch (e) {
            console.log("Error deleting remote books", e);
            return false;
        }
    },

    // Book ids on the server, without the book contents. null if the request fails.
    async fetchRemoteBookIds() {
        const token = (await StorageService.getOratorJson())?.login_token;
        if (!token) return null;

        try {
            const res = await fetch('https://api.orator-audio.com/api/books/ids', {
                method: 'GET',
                headers: {'Authorization': `Bearer ${token}`}
            });

            if (!res.ok) {
                console.log("Failed to fetch remote book ids", res.status);
                return null;
            }

            const data = await res.json();
            return Array.isArray(data?.book_ids) ? data.book_ids : null;
        } catch (e) {
            console.log("Error fetching remote book ids", e);
            return null;
        }
    },

    // Downloads only the given books, in batches. Returns how many were saved.
    async downloadBooks(bookIds) {
        const token = (await StorageService.getOratorJson())?.login_token;
        if (!token) return 0;

        const batchSize = 20;
        let saved = 0;

        for (let i = 0; i < bookIds.length; i += batchSize) {
            const batch = bookIds.slice(i, i + batchSize);
            const percent = Math.max(1, Math.round((i / bookIds.length) * 100));
            App.showMessageBoard("Orator", `Downloading new books (${i + 1} of ${bookIds.length})…`, percent);

            try {
                const res = await fetch('https://api.orator-audio.com/api/books/by-ids', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'Authorization': `Bearer ${token}`
                    },
                    body: JSON.stringify({book_ids: batch})
                });

                if (!res.ok) {
                    console.log("Failed to download books", res.status);
                    continue;
                }

                const data = await res.json();

                for (const bookData of data.books ?? []) {
                    try {
                        const book = JSON.parse(bookData);
                        if (!book?.id) continue;
                        await StorageService.db.books.put(book);
                        saved++;
                    } catch (e) {
                        console.error("Error saving downloaded book", e);
                    }
                }
            } catch (e) {
                console.log("Error downloading books", e);
            }
        }

        return saved;
    },

    // Brings this device's books in line with the server and the delete records:
    // deletes local books deleted elsewhere, re-sends server deletes that didn't go through,
    // and downloads only books this device doesn't have. Returns true if local books changed.
    async syncBooksWithServer() {
        App.setStartupStatus("Checking your library…");
        const serverIds = await this.fetchRemoteBookIds();
        if (!serverIds) return false;

        const orator = await StorageService.getOratorJson();
        const localIds = new Set(await StorageService.db.books.toCollection().primaryKeys());
        let changed = false;

        // Books deleted on another device. A local copy imported after the delete is kept.
        const toDelete = [];
        for (const bookId of localIds) {
            if (!this.isBookDeleted(orator, bookId)) continue;
            const book = await StorageService.db.books.get(bookId);
            if ((book?.importId ?? 0) > orator.deletedBooks[bookId].at) continue;
            toDelete.push(bookId);
        }

        if (toDelete.length > 0) {
            App.setStartupStatus(`Removing ${toDelete.length} deleted ${toDelete.length === 1 ? 'book' : 'books'}…`);
            console.log("Deleting books removed on another device", toDelete);
            await StorageService.db.books.bulkDelete(toDelete);
            changed = true;
        }

        // News is fetched daily and removed locally when hidden, so it never comes from the
        // server. Old clients uploaded some; those are removed below instead of downloaded.
        const isNews = bookId => String(bookId).startsWith('news/');

        const deletedOnServerPending = serverIds.filter(bookId => isNews(bookId) || this.isBookDeleted(orator, bookId));
        if (deletedOnServerPending.length > 0) {
            console.log("Re-sending book deletes to the server", deletedOnServerPending);
            await this.deleteRemoteBooks(deletedOnServerPending);
        }

        const missing = serverIds.filter(bookId => !isNews(bookId) && !this.isBookDeleted(orator, bookId) && !localIds.has(bookId));
        if (missing.length > 0) {
            console.log(`Downloading ${missing.length} missing book(s)`);
            if (await this.downloadBooks(missing) > 0) changed = true;
        }

        return changed;
    },

    // Runs once at startup. Pulls the server copy when this device has never synced, or when another
    // device has uploaded since this one last synced. Then syncs books by id, downloading only the
    // missing ones. force = true (Force Sync button) always pulls and re-downloads the whole library.
    async checkForRemoteSessionUpdate(force = false) {
        // While a reload is pending, keep "Refreshing…" up instead of clearing it.
        let reloading = false;

        try {
            const orator = await StorageService.getOratorJson();
            const token = orator?.login_token;
            if (!token) return;

            App.setStartupStatus("Checking for updates…");
            const remoteOratorJson = await this.fetchUserOratorJson({silent: true});
            if (!remoteOratorJson) return;

            const localVersion = await StorageService.getLastSentToServerAt();
            const remoteVersion = this.getRemoteVersion(remoteOratorJson);
            const shouldPull = force || localVersion === null || localVersion !== remoteVersion;

            if (shouldPull) {
                console.log(force
                    ? "Force sync requested, syncing session"
                    : localVersion === null
                        ? "Never synced on this device, pulling server orator json"
                        : "Another device uploaded since last sync, pulling server orator json");

                App.setStartupStatus("Syncing from your other devices…");
                await this.pullRemoteOratorJson(remoteOratorJson);
            } else {
                console.log("Server orator json unchanged since last sync");
            }

            // Force Sync re-downloads the whole library (message board, then reload).
            if (force) {
                await this.importRemoteBooks();
                return;
            }

            // Runs every startup: one small id request. Books are only downloaded when missing,
            // which also catches books added elsewhere that the pre-upload check pulled in.
            const booksChanged = await this.syncBooksWithServer();

            // The library and settings were already rendered from the old data. The stored
            // version now matches the server, so this reload doesn't pull again.
            if (shouldPull || booksChanged) {
                reloading = true;
                App.setStartupStatus("Refreshing…");
                window.location.reload();
            }

        } catch (e) {
            console.log("Background session sync check failed", e);
        } finally {
            App.hideMessageBoard();
            if (!reloading) App.clearStartupStatus();
        }
    },

    async importRemoteBooks() {
        console.log("Importing remote books");

        const token = (await StorageService.getOratorJson())?.login_token;
        if (!token) {
            console.error("No valid token found for remote book import");
            return;
        }

        App.showMessageBoard("Orator", "Importing your library...", 1);

        const remoteBooks = [];
        const batchSize = 50;

        let start = 0;
        let totalBooks = null;
        let isFailure = false;
        let bytesLoaded = 0;
        let lastPercent = 1;
        let totalBytes = null;

        // Redraws the byte count every second, including while a page is still downloading.
        // With the API's total size, the bar follows bytes; otherwise it keeps the page-based percent.
        const showBytes = () => {
            const loadedMb = (bytesLoaded / 1024 / 1024).toFixed(1);

            if (!totalBytes) {
                App.showMessageBoard("Orator", `${loadedMb} MB loaded`, lastPercent);
                return;
            }

            const percent = Math.max(1, Math.min(99, Math.round((bytesLoaded / totalBytes) * 100)));
            const totalMb = (totalBytes / 1024 / 1024).toFixed(1);
            App.showMessageBoard("Orator", `${loadedMb} / ${totalMb} MB loaded`, percent);
        };
        const ticker = setInterval(showBytes, 1000);

        // Reads the body in chunks so bytesLoaded grows during the download.
        const readBody = async (res) => {
            if (!res.body) {
                const buf = await res.arrayBuffer();
                bytesLoaded += buf.byteLength;
                return buf;
            }

            const reader = res.body.getReader();
            const chunks = [];
            let size = 0;

            while (true) {
                const {done, value} = await reader.read();
                if (done) break;

                chunks.push(value);
                size += value.length;
                bytesLoaded += value.length;
            }

            const out = new Uint8Array(size);
            let offset = 0;
            for (const chunk of chunks) {
                out.set(chunk, offset);
                offset += chunk.length;
            }

            return out;
        };

        try {
            while (true) {
                // The first request asks for one book: its total_books and total_bytes come back
                // quickly, so the progress bar has a total before the bulk pages arrive.
                const pageLength = start === 0 ? 1 : batchSize;

                const res = await fetch(
                    `https://api.orator-audio.com/api/books?start=${start}&length=${pageLength}`,
                    {
                        method: 'GET',
                        headers: {
                            'Authorization': `Bearer ${token}`
                        }
                    }
                );

                if (!res.ok) {
                    console.error("Failed to fetch remote books", res.status);
                    isFailure = true;
                    break;
                }

                const buffer = await readBody(res);
                const data = JSON.parse(new TextDecoder().decode(buffer));

                if (!data.books) {
                    console.error("No books found in remote response");
                    isFailure = true;
                    break;
                }

                if (totalBooks === null) {
                    totalBooks = data.total_books ?? 0;
                    totalBytes = typeof data.total_bytes === 'number' ? data.total_bytes : null;
                }

                const booksReceived = data.books.length;

                start += booksReceived;
                remoteBooks.push(...data.books);

                console.log(`Imported ${start}/${totalBooks}`);

                const percent = totalBooks
                    ? Math.round((start / totalBooks) * 100)
                    : null;

                lastPercent = Math.max(1, percent ?? lastPercent);
                showBytes();

                if (totalBooks && start >= totalBooks) {
                    break;
                }

                if (booksReceived < pageLength) {
                    break;
                }
            }

            if (isFailure) {
                console.error("Import failed midway");
                App.showMessageBoard('Orator', 'Import failed.', 100, 2000);
                return;
            }

            console.log("Import complete");

        } catch (err) {
            console.error("Unexpected error during import", err);
            App.showMessageBoard('Orator', 'Import failed.', 100, 2000);
        } finally {
            clearInterval(ticker);
            App.hideMessageBoard();
        }

        if (!remoteBooks) {
            console.log("No remote books to import");
            App.hideMessageBoard();
            return;
        }

        const oratorForImport = await StorageService.getOratorJson();

        for (let book of remoteBooks) {
            if (!book) continue;

            try {
                book = JSON.parse(book);

                if (!book.id) continue;

                // News is fetched daily, never restored from the server.
                if (String(book.id).startsWith('news/')) continue;

                // Skip books deleted on some device whose server copy wasn't removed yet.
                if (this.isBookDeleted(oratorForImport, book.id)
                    && (book.importId ?? 0) <= oratorForImport.deletedBooks[book.id].at) continue;

                await StorageService.db.books.put(book);
            } catch (e) {
                console.error("Error importing book", book, e);
            }
        }

        App.showMessageBoard("Orator", "Library sync complete", 100, 2000);
        window.location.reload();
    },

    async login(email, password) {
        App.showMessageBoard("Orator", "Logging in, please wait...", 75);

        try {
            const response = await fetch('https://api.orator-audio.com/api/login', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({email, password})
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data?.error?.message || "Login failed");
            }

            await this.handleAuthSuccess(data);

        } catch (e) {
            App.showMessageBoard("Orator", e.message, 100, 5000);
        }
    },

    async register(name, email, password) {
        App.showMessageBoard("Orator", "Registering, please wait...", 50);

        try {
            const response = await fetch('https://api.orator-audio.com/api/register', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({name, email, password})
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data?.error?.message || "Registration failed");
            }

            await this.handleAuthSuccess(data);

        } catch (e) {
            App.showMessageBoard("Orator", e.message, 100, 5000);
        }
    },

    async handleAuthSuccess(data) {
        const orator = await StorageService.getOratorJson();

        orator.login_token = data.token;
        orator.user = data.user;

        await StorageService.writeOratorJson(orator, {skipSync: true});

        console.log("Auth success, reloading app");

        location.reload(); // cleanest reset (matches your versioning style)
    },

    async logout() {
        App.showMessageBoard("Orator", "Logging out...", 100);

        const orator = await StorageService.getOratorJson();

        delete orator.login_token;
        delete orator.user;

        // Logged-out users don't get the superuser replacements
        await StorageService.writeSuperuserReplacements([]);
        // The next login (possibly another account) starts as "never synced" and pulls.
        await StorageService.writeLastSentToServerAt(null);
        await StorageService.writeOratorJson(orator, {skipSync: true});

        location.reload();
    },

    // force = true skips the rate limit (used when playback stops). An in-progress sync still wins.
    async updateUserOratorJson(oratorJson, {syncBooks = false, force = false} = {}) {

        const now = Date.now();

        if (this.oratorSyncInProgress) {
            console.log("Orator sync skipped (already in progress)");
            return;
        }

        if ((now - this.lastOratorSyncAt < this.SYNC_INTERVAL) && !syncBooks && !force) {
            console.log("Orator sync skipped (rate limited)");
            return;
        }

        const token = (await StorageService.getOratorJson())?.login_token;

        if (!token) {
            console.log("No token, skipping sync");
            return;
        }

        console.log("Syncing orator json");

        this.oratorSyncInProgress = true;

        try {

            // Pre-upload check: if another device uploaded since this one last synced, merge the
            // server copy in first so this upload doesn't overwrite it with stale data. No reload
            // here; the merged data shows from the next app start.
            const remoteOratorJson = await this.fetchUserOratorJson({silent: true});
            if (remoteOratorJson) {
                const localVersion = await StorageService.getLastSentToServerAt();
                if (localVersion !== this.getRemoteVersion(remoteOratorJson)) {
                    console.log("Server orator json changed since last sync, merging before upload");
                    oratorJson = await this.pullRemoteOratorJson(remoteOratorJson);
                }
            }

            const version = Date.now();

            const fetchTasks = [
                fetch('https://api.orator-audio.com/api/orator', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'Authorization': `Bearer ${token}`
                    },
                    body: JSON.stringify({
                        orator_json: {...oratorJson, lastSentToServerAt: version},
                    })
                })
            ];

            if (syncBooks) {
                fetchTasks.push(this.syncBooks(token, syncBooks));
            }

            const fetchTasksResponses = await Promise.all(fetchTasks);
            const response = fetchTasksResponses[0];

            if (!response.ok) {
                console.log("Failed to sync orator json", response.status);
                return;
            }

            this.lastOratorSyncAt = now;

            // Only recorded once the server has confirmed the save.
            await StorageService.writeLastSentToServerAt(version);

            console.log("Orator json synced");

        } catch (e) {
            console.log("Error syncing orator json", e);
        } finally {
            this.oratorSyncInProgress = false;
        }
    },

    async syncBooks(token, syncbooks) {

        console.log("Syncing books");

        App.showMessageBoard("Orator", "Syncing your books...", 0);

        try {

            if (!syncbooks) {
                console.log("No books to sync");
                App.hideMessageBoard();
                return;
            }

            const results = [];
            const concurrency = 10;
            const batchesCount = Math.ceil(syncbooks.length / concurrency);
            let currentBatch = 0;

            for (let i = 0; i < syncbooks.length; i += concurrency) {
                currentBatch++;
                const syncBooksBatch = syncbooks.slice(i, i + concurrency);
                const bookTitles = syncBooksBatch.map(book => book.title).join('</br>');
                const batchProgress = `Syncing library: ${currentBatch} of ${batchesCount}`;

                const bookStrings = JSON.stringify(syncBooksBatch);

                const uuid = Date.now();
                const parts = bookStrings.match(new RegExp(`.{1,${this.BOOK_UPLOAD_CHUNK_SIZE}}`, 'g'));

                let hasFailure = false;
                let progress = 0;

                for (let i = 0; i < parts.length; i += concurrency) {
                    if (hasFailure) break;

                    const batch = parts.slice(i, i + concurrency);

                    const batchPromises = batch.map(async (part, batchIndex) => {
                        const index = i + batchIndex;

                        const response = await fetch('https://api.orator-audio.com/api/books', {
                            method: 'POST',
                            headers: {
                                'Content-Type': 'application/json',
                                'Authorization': `Bearer ${token}`
                            },
                            body: JSON.stringify({
                                uuid: uuid,
                                books_string_part: part,
                                uploaded: index,
                                total: parts.length
                            })
                        });

                        if (!response.ok) {
                            console.log("Failed to sync book part", [index, response.status]);
                            hasFailure = true;
                            throw new Error(`Failed to sync book part ${index}`);
                        }

                        const data = await response.json();
                        console.log(`Book part synced successfully ${index}`, data);

                        progress++;

                        const percent = Math.round((progress / parts.length) * 100);
                        App.showMessageBoard("Orator", `${batchProgress}</br>Titles:</br><div style="font-size: 0.7em;">${bookTitles}</div></br>${percent}%`, percent);
                        return data;
                    });

                    const batchResults = await Promise.all(batchPromises);
                    results.push(...batchResults);
                }
            }

            const allBooks = results.flat();
            console.log("All books synced", allBooks);

        } catch (e) {
            console.log("Error syncing books", e);
        } finally {
            App.hideMessageBoard();
        }

    },

    async fetchUserOratorJson({silent = false} = {}) {
        const token = (await StorageService.getOratorJson())?.login_token;

        if (!token) {
            console.log("No token, cannot fetch user orator json");
            return null;
        }

        if (!silent) App.showMessageBoard("Orator", "Syncing your settings...", 70);

        try {
            const res = await fetch('https://api.orator-audio.com/api/orator', {
                method: 'GET',
                headers: {
                    'Authorization': `Bearer ${token}`
                }
            });

            if (!res.ok) {
                console.log("Failed to fetch user orator json");
                return null;
            }

            const data = await res.json();
            console.log("Remote orator json", data);

            if (!data?.orator_json) {
                console.log("No remote orator json found");
                return null;
            }

            return data.orator_json;

        } catch (e) {
            console.log("Error fetching user orator json", e);
            return null;

        } finally {
            if (!silent) App.hideMessageBoard();
        }
    },

    setEventHandlers() {

        $('#form-login').on('submit', async (e) => {
            e.preventDefault();

            const email = $('#login-email').val().trim();
            const password = $('#login-password').val().trim();

            await this.login(email, password);
        });

        $('#form-register').on('submit', async (e) => {
            e.preventDefault();

            const name = $('#register-name').val().trim();
            const email = $('#register-email').val().trim();
            const password = $('#register-password').val().trim();

            await this.register(name, email, password);
        });
    }
};