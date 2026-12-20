const SettingsService = {

    async init() {

        const orator = await StorageService.getOratorJson();
        const config = orator.config;

        this.$settings = $("#playback-settings");

        this.$speechService = $('#speech-service-input');
        this.$speechVoice = $('#speech-voice-input');
        this.$speechSpeed = $('#speech-speed-input');
        this.$speechPitch = $('#speech-pitch-input');
        this.$speechReplacements = $('.speech-cust-items');

        this.$fontInput = $('#font-input');
        this.$fontSize = $('#font-size-input');
        this.$fontLine = $('#font-line-input');
        this.$fontSpacing = $('#font-spacing-input');
        this.$fontWeight = $('#font-weight-input');
        this.$showNewsInLibrary = $('#show-news-in-library-input');
        this.$visualizerBarCount = $('#visualizer-bar-count-input');

        config.pitch = config.pitch ?? 1.0;
        config.fontColor = config.fontColor ?? "#000000";
        config.highlightColor = config.highlightColor ?? "#00ff00";
        config.backgroundColor = config.backgroundColor ?? "#eeeeee";
        config.customFonts = config.customFonts ?? [];
        config.showNewsInLibrary = config.showNewsInLibrary ?? false;
        config.visualizerBarCount = config.visualizerBarCount ?? 5;

        // Migrate the old on/off "Make Font Bold" (textShadow) to the Font Weight slider
        if (config.fontWeight === undefined) {
            config.fontWeight = config.textShadow === false ? 0 : 5;
        }
        delete config.textShadow;

        this.config = config;
        this.saving = false;

        if (!this.configMonitor) {

            this.renderFirstLoad();

            this.configMonitor = setInterval(() => this.monitorConfig(), 1000);

        }

        await CustomFontService.init(config);
        this.loadSettings(config);
    },

    renderFirstLoad() {
        KOKORO_VOICES.forEach((voice) => {

            this.$settings.find('.check-box-group-voice.kokoro').append(
                `
                <div class="kokoro-voice-item">
                    <div class="form-check">
                        <input class="form-check-input" type="checkbox" value="${voice}" id="kv_${voice}">
                        <label class="form-check-label" for="kv_${voice}">
                            ${voice.replaceAll('_', ' ').toUpperCase()}
                        </label>
                    </div>
                    <div class="kokoro-voice-blend-controls">
                        <button class="btn btn-sm btn-outline-secondary blend-decrease" data-voice="${voice}">-</button>
                        <input type="number" class="blend-amount-input" id="kv_amount_${voice}" value="1" min="1" max="10" readonly>
                        <button class="btn btn-sm btn-outline-secondary blend-increase" data-voice="${voice}">+</button>
                    </div>
                </div>
                `
            )

        });

        this.$settings.find('.check-box-group-voice.kokoro').on('click', '.blend-increase, .blend-decrease', (e) => {
            const $btn = $(e.currentTarget);
            const voice = $btn.data('voice');
            const $input = $(`#kv_amount_${voice}`);
            let val = parseInt($input.val());

            if ($btn.hasClass('blend-increase')) {
                if (val < 10) val++;
            } else {
                if (val > 1) val--;
            }

            $input.val(val);
            this.monitorConfig();
        });

        this.$settings.find('.check-box-group-voice.kokoro').on('change', 'input[type="checkbox"]', () => {
            this.monitorConfig();
        });

        this.$settings.find('.check-box-group-voice.edgetts').on('change', 'input[type="radio"]', () => {
            this.monitorConfig();
        });

        this.$settings.find('.check-box-group-voice.pockettts').on('change', 'input[type="radio"]', () => {
            this.monitorConfig();
        });

        this.$settings.find('.check-box-group-voice.fishaudio').on('change', 'input[type="radio"]', () => {
            this.monitorConfig();
        });

        this.$settings.find('.check-box-group-voice.supertonic').on('change', 'input[type="radio"]', () => {
            this.monitorConfig();
        });

        this.$speechService.on('change', () => {
            const selectedService = this.$speechService.val();
            if (selectedService === DEFAULT_EDGE_TTS_URL) {
                const $edgeVoices = this.$settings.find('.check-box-group-voice.edgetts input[type="radio"]');
                if ($edgeVoices.length > 0 && !this.$settings.find('.check-box-group-voice.edgetts input[type="radio"]:checked').length) {
                    $edgeVoices.first().prop('checked', true);
                }
            } else if (selectedService === DEFAULT_POCKET_TTS_URL) {
                const $pocketVoices = this.$settings.find('.check-box-group-voice.pockettts input[type="radio"]');
                if ($pocketVoices.length > 0 && !this.$settings.find('.check-box-group-voice.pockettts input[type="radio"]:checked').length) {
                    $pocketVoices.first().prop('checked', true);
                }
            } else if (selectedService === DEFAULT_SUPERTONIC_URL) {
                const $supertonicVoices = this.$settings.find('.check-box-group-voice.supertonic input[type="radio"]');
                if ($supertonicVoices.length > 0 && !this.$settings.find('.check-box-group-voice.supertonic input[type="radio"]:checked').length) {
                    $supertonicVoices.first().prop('checked', true);
                }
            }
            this.monitorConfig();
        });

        EDGETTS_VOICES.forEach((voice) => {

            this.$settings.find('.check-box-group-voice.edgetts').append(
                `
                <div class="form-check">
                    <input class="form-check-input" type="radio" value="${voice}" id="ev_${voice}" name="radio_edgetts_voice">
                    <label class="form-check-label" for="ev_${voice}">
                        ${voice}
                    </label>
                </div>
                `
            )

        });

        POCKET_TTS_VOICES.forEach((voice) => {

            this.$settings.find('.check-box-group-voice.pockettts').append(
                `
                <div class="form-check">
                    <input class="form-check-input" type="radio" value="${voice}" id="pv_${voice}" name="radio_pockettts_voice">
                    <label class="form-check-label" for="pv_${voice}">
                        ${SettingsService.pocketTtsVoiceLabel(voice)}
                    </label>
                </div>
                `
            )

        });

        Object.entries(FISH_AUDIO_VOICES).forEach(([displayName, referenceId]) => {

            this.$settings.find('.check-box-group-voice.fishaudio').append(
                `
                <div class="form-check">
                    <input class="form-check-input" type="radio" value="${referenceId}" id="fav_${referenceId}" name="radio_fishaudio_voice">
                    <label class="form-check-label" for="fav_${referenceId}">
                        ${displayName}
                    </label>
                </div>
                `
            )

        });

        Object.entries(SUPERTONIC_VOICES).forEach(([displayName, voiceId]) => {

            this.$settings.find('.check-box-group-voice.supertonic').append(
                `
                <div class="form-check">
                    <input class="form-check-input" type="radio" value="${voiceId}" id="stv_${voiceId}" name="radio_supertonic_voice">
                    <label class="form-check-label" for="stv_${voiceId}">
                        ${displayName}
                    </label>
                </div>
                `
            )

        });

        ORATOR_FONTS.forEach(font => {
            this.$fontInput.append(
                `
                <option value="${font}" style="font-family:'${font}'">
                    ${font}
                </option>
                `
            );
        });

        const createPicker = (el, defaultColor) => {
            return Pickr.create({
                el: el,
                theme: 'nano',
                default: defaultColor,
                components: {
                    preview: true,
                    opacity: true,
                    hue: true,
                    interaction: {input: true, save: true}
                }
            });
        };

        this.pickers = {
            font: createPicker('#font-color-picker', this.config.fontColor),
            highlight: createPicker('#font-highlight-picker', this.config.highlightColor),
            background: createPicker('#font-background-picker', this.config.backgroundColor)
        };

        Object.values(this.pickers).forEach(p => {

            p.on('change', (color) => {
                p.applyColor(true); // Forces the color to be applied to the button
            });

            p.on('save', (color) => {
                p.hide();
                this.monitorConfig();
            });

        });

        this.$settings.on('click', '.font-increase, .font-decrease', (e) => {
            const $btn = $(e.currentTarget);
            const targetId = $btn.data('target');
            const $input = $(`#${targetId}`);
            const step = parseFloat($input.attr('step')) || 1;
            let val = parseFloat($input.val());

            if ($btn.hasClass('font-increase')) {
                val += step;
            } else {
                val -= step;
            }

            const min = parseFloat($input.attr('min'));
            const max = parseFloat($input.attr('max'));

            if (!isNaN(min) && val < min) val = min;
            if (!isNaN(max) && val > max) val = max;

            $input.val(val);
            $input.parent().find('span').text(val); // Manually update span
            $input.trigger('change'); // Trigger change for app.js if needed
            this.monitorConfig();
        });

        this.$fontWeight.on('input change', (e) => {
            this.updateFontWeightLabel();
            if (e.type === 'change') this.monitorConfig();
        });

        this.$showNewsInLibrary.on('change', () => {
            this.monitorConfig();
        });
    },

    // '000_EmmaWatson.wav' -> 'Emma Watson', 'peter_yearsley' -> 'Peter Yearsley'
    pocketTtsVoiceLabel(voice) {
        return voice
            .replace(/^000_/, '')
            .replace(/\.wav$/i, '')
            .replace(/_/g, ' ')
            .replace(/([a-z])([A-Z])/g, '$1 $2')
            .replace(/\b\w/g, c => c.toUpperCase());
    },

    loadSettings(config) {
        this.$speechService.val(config.ttsUrl);

        let selectedSpeechService = "kokoro";
        if (config.ttsUrl === DEFAULT_EDGE_TTS_URL) {
            selectedSpeechService = "edgetts";
        } else if (config.ttsUrl === DEFAULT_POCKET_TTS_URL) {
            selectedSpeechService = "pockettts";
        } else if (config.ttsUrl === DEFAULT_FISH_AUDIO_URL) {
            selectedSpeechService = "fishaudio";
        } else if (config.ttsUrl === DEFAULT_ZONOS_URL) {
            // No voice group for Zonos yet, so no group is shown
            selectedSpeechService = "zonos";
        } else if (config.ttsUrl === DEFAULT_SUPERTONIC_URL) {
            selectedSpeechService = "supertonic";
        }

        this.$settings.find('.check-box-group-voice').removeClass('active');
        this.$settings.find(`.check-box-group-voice.${selectedSpeechService}`).addClass('active');

        this.$speechVoice.prop('disabled', selectedSpeechService !== 'fishaudio');
        this.$speechVoice.attr('placeholder', selectedSpeechService === 'fishaudio' ? '933563129e564b19a115bedd57b7406a' : 'af_heart');

        this.$speechVoice.val(config.voice);

        if (selectedSpeechService === 'kokoro') {
            config.voice
                .split('+')
                .map(v => {
                    const voice = v.substring(0, v.indexOf('('));
                    const amount = v.substring(v.indexOf('(') + 1, v.indexOf(')'));
                    if (KOKORO_VOICES.indexOf(voice) >= 0) {
                        this.$settings.find(`.check-box-group-voice.${selectedSpeechService} #kv_${voice}`).prop('checked', true);
                        this.$settings.find(`.check-box-group-voice.${selectedSpeechService} #kv_amount_${voice}`).val(amount);
                    }
                });
        }

        if (selectedSpeechService === 'edgetts') {
            if (EDGETTS_VOICES.indexOf(config.voice) >= 0) {
                this.$settings.find(`.check-box-group-voice.${selectedSpeechService} #ev_${config.voice}`).prop('checked', true);
            }
        }

        if (selectedSpeechService === 'pockettts') {
            if (POCKET_TTS_VOICES.indexOf(config.voice) >= 0) {
                // Attribute selector: custom voice ids contain '.', which breaks an #id selector
                this.$settings.find('.check-box-group-voice.pockettts input[type="radio"]').filter((i, el) => el.value === config.voice).prop('checked', true);
            }
        }

        if (selectedSpeechService === 'fishaudio') {
            let referenceId = config.voice;
            let displayName = Object.entries(FISH_AUDIO_VOICES).find(([_, id]) => id === referenceId)?.[0];

            if (!displayName) {
                const [firstDisplayName, firstReferenceId] = Object.entries(FISH_AUDIO_VOICES)[0];
                referenceId = firstReferenceId;
                displayName = firstDisplayName;
                config.voice = referenceId;
                this.saveSettings(config);
                ReaderService.updateTempOratorConfig(config);
            }

            this.$settings.find(`.check-box-group-voice.fishaudio #fav_${referenceId}`).prop('checked', true);
            this.$speechVoice.val(displayName);
        }

        if (selectedSpeechService === 'supertonic') {
            // Fall back to the first voice when the saved one isn't a Supertonic voice
            // (e.g. right after switching from another service).
            if (Object.values(SUPERTONIC_VOICES).indexOf(config.voice) < 0) {
                config.voice = Object.values(SUPERTONIC_VOICES)[0];
                this.saveSettings(config);
                ReaderService.updateTempOratorConfig(config);
            }

            this.$settings.find(`.check-box-group-voice.supertonic #stv_${config.voice}`).prop('checked', true);
            this.$speechVoice.val(config.voice);
        }

        this.$speechSpeed.val(config.speed);
        this.$speechSpeed.parent().find('span').text(config.speed);

        this.$speechPitch.val(config.pitch);
        this.$speechPitch.parent().find('span').text(config.pitch);

        if (config.replacements) {

            this.$speechReplacements.empty();

            config.replacements.forEach((rep, id) => {
                this.$speechReplacements.append(this.prepareReplacementHtml(rep, id));
            });
        }

        // Typography
        this.$fontInput.val(config.fontFamily);

        this.$fontSize.val(config.fontSize);
        this.$fontSize.parent().find('span').text(config.fontSize);

        this.$fontLine.val(config.lineHeight);
        this.$fontLine.parent().find('span').text(config.lineHeight);

        this.$fontSpacing.val(config.letterSpacing);
        this.$fontSpacing.parent().find('span').text(config.letterSpacing);

        this.$fontWeight.val(config.fontWeight);
        this.updateFontWeightLabel();
        this.$showNewsInLibrary.prop('checked', config.showNewsInLibrary ?? false);

        this.$visualizerBarCount.val(config.visualizerBarCount);
        this.$visualizerBarCount.parent().find('span').text(config.visualizerBarCount);
        if (typeof VisualizerService !== 'undefined') {
            VisualizerService.setBarCount(config.visualizerBarCount);
        }

        // Colors
        this.pickers.font.setColor(config.fontColor);
        this.pickers.highlight.setColor(config.highlightColor);
        this.pickers.background.setColor(config.backgroundColor);

        // Apply the styles
        this.applyStyles(config);

        console.log("Loaded settings", config);
    },

    prepareReplacementHtml(rep, id) {
        return `
            <div class="speech-cust-item">
                <div class="form-floating">
                  <input type="text" class="form-control speech-replacement-input-left" id="speech-replacement-left-${id}" placeholder="replace this" value="${rep[0]}">
                  <label for="speech-replacement-left-${id}">Replace</label>
                </div>
                <div class="form-floating">
                  <input type="text" class="form-control speech-replacement-input-right" id="speech-replacement-right-${id}" placeholder="with this" value="${rep[1]}">
                  <label for="speech-replacement-right-${id}">Correct Pronounciation</label>
                </div>
                <button class="btn btn-sm speech-replacement-remove" data-id="${id}">
                    <i class="bi bi-trash3-fill"></i>
                </button>
            </div>
        `;
    },

    isActive() {
        return this.$settings.hasClass('active');
    },

    async saveSettings(config) {
        const orator = await StorageService.getOratorJson();
        orator.config = config;
        await StorageService.writeOratorJson(orator);
    },

    async monitorConfig() {
        if (!this.isActive() || this.saving) return;

        const newConfig = this.buildConfigJson();
        if (JSON.stringify(newConfig) === JSON.stringify(this.config)) return false;

        const isSpeechServiceChanged = newConfig.ttsUrl !== this.config.ttsUrl;

        if (
            newConfig.ttsUrl !== this.config.ttsUrl
            || newConfig.voice !== this.config.voice
            || newConfig.speed !== this.config.speed
            || newConfig.pitch !== this.config.pitch
            || JSON.stringify(newConfig.replacements) !== JSON.stringify(this.config.replacements)
        ) {
            newConfig.updatedAt = Date.now();
            ReaderService.stop();
        }

        const isFontChanged = (
            newConfig.fontFamily !== this.config.fontFamily
            || newConfig.fontSize !== this.config.fontSize
            || newConfig.lineHeight !== this.config.lineHeight
            || newConfig.letterSpacing !== this.config.letterSpacing
            || newConfig.fontWeight !== this.config.fontWeight
        );

        const isVisualizerChanged = newConfig.visualizerBarCount !== this.config.visualizerBarCount;

        console.log("Monitoring config", this.config, newConfig);

        this.saving = true;
        this.config = newConfig;

        this.applyStyles(newConfig);

        ReaderService.updateTempOratorConfig(newConfig);
        await this.saveSettings(newConfig);

        if (isFontChanged) {
            await App.sleep(1000);
            ReaderService.scrollToParagraph(undefined, undefined);
        }

        if (isVisualizerChanged && typeof VisualizerService !== 'undefined') {
            VisualizerService.setBarCount(newConfig.visualizerBarCount);
        }

        if (isSpeechServiceChanged) this.loadSettings(newConfig);

        this.saving = false;
    },

    buildConfigJson() {
        let speechVoice = "";
        const selectedService = this.$speechService.val();

        if (KOKORO_FAMILY_URLS.indexOf(selectedService) >= 0) {
            const checkedVoices = $('.check-box-group-voice.kokoro input:checked');
            if (checkedVoices.length === 1) {
                speechVoice = checkedVoices.val();
            } else {
                speechVoice = checkedVoices.map((i, el) => {
                    const voice = $(el).val();
                    const amount = $(`#kv_amount_${voice}`).val();
                    return `${voice}(${amount})`;
                }).get().join("+");
            }
        } else if (selectedService === DEFAULT_EDGE_TTS_URL) {
            speechVoice = $('.check-box-group-voice.edgetts input:checked').map((i, el) => $(el).val()).get().join("+");
        } else if (selectedService === DEFAULT_POCKET_TTS_URL) {
            speechVoice = $('.check-box-group-voice.pockettts input:checked').map((i, el) => $(el).val()).get().join("+");
        } else if (selectedService === DEFAULT_FISH_AUDIO_URL) {
            speechVoice = $('.check-box-group-voice.fishaudio input:checked').val() || '';
        } else if (selectedService === DEFAULT_ZONOS_URL) {
            speechVoice = ZONOS_VOICE;
        } else if (selectedService === DEFAULT_SUPERTONIC_URL) {
            speechVoice = $('.check-box-group-voice.supertonic input:checked').val() || '';
        } else {
            speechVoice = this.$speechVoice.val();
        }

        this.$speechVoice.val(speechVoice);

        const config = structuredClone(this.config);
        config.ttsUrl = this.$speechService.val().trim();
        config.voice = this.$speechVoice.val().trim();
        config.speed = this.$speechSpeed.val().trim();
        config.pitch = this.$speechPitch.val().trim();

        const replacements = [];
        this.$speechReplacements.find('.speech-cust-item').each((idx, rep) => {
            const $rep = $(rep);
            const left = $rep.find('.speech-replacement-input-left').val().trim();
            const right = $rep.find('.speech-replacement-input-right').val().trim();
            replacements.push([left, right]);
        });

        config.replacements = replacements;

        // Typography
        config.fontFamily = this.$fontInput.val();
        config.fontSize = parseInt(this.$fontSize.val());
        config.lineHeight = parseInt(this.$fontLine.val());
        config.letterSpacing = parseInt(this.$fontSpacing.val());
        config.fontWeight = parseInt(this.$fontWeight.val());
        config.showNewsInLibrary = this.$showNewsInLibrary.prop('checked');

        // Visualizer
        config.visualizerBarCount = parseInt(this.$visualizerBarCount.val());

        // Colors
        config.fontColor = this.pickers.font.getColor().toHEXA().toString();
        config.highlightColor = this.pickers.highlight.getColor().toHEXA().toString();
        config.backgroundColor = this.pickers.background.getColor().toHEXA().toString();

        return config;
    },

    addNewSpeechReplacement() {
        const newConfig = this.buildConfigJson();
        const replacements = newConfig.replacements ?? [];
        this.$speechReplacements.append(this.prepareReplacementHtml(['', ''], replacements));
    },

    removeSpeechReplacement(button) {
        $(button).closest('.speech-cust-item').remove();
    },

    async applyStyles(config) {
        const hlColorWoTrans = config.highlightColor.substring(0, 7);
        const hlColorDarkened = this.darkenHex(config.highlightColor, 20);
        const scrollMarginTop = config.lineHeight * (config.lineHeight < 25 ? 3 : 1);
        const fontWeightStroke = +(this.clampFontWeight(config.fontWeight) * ORATOR_FONT_WEIGHT_STEP_EM).toFixed(4);
        const fontWeightStyle = fontWeightStroke > 0
            ? `-webkit-text-stroke: ${fontWeightStroke}em currentColor;`
            : '-webkit-text-stroke: 0;';

        $('#app-styles').html(`
            .reader-container p {
                font-family: '${config.fontFamily}' !important;
                color: ${config.fontColor} !important;
                font-size: ${config.fontSize}pt !important;
                line-height: ${config.lineHeight}pt !important;
                letter-spacing: ${config.letterSpacing}px !important;
                ${fontWeightStyle}
            }
            .reader-container-wrapper {
                background-color: ${config.backgroundColor} !important;
            }
            
            .playback-chapters-list {
                color: ${config.fontColor} !important;
                background-color: ${config.backgroundColor} !important;
            }
            
            .reader-container .reader-paragraph {
                scroll-margin-top: ${scrollMarginTop}pt !important;
            }
            
            /*
            .reader-container .reader-paragraph.active {
                background-color: ${config.highlightColor} !important;
            }
            */
            
            .reader-container .highlight {
                background-color: ${config.highlightColor} !important;
                border: 1px solid ${hlColorDarkened} !important;
                /*background: linear-gradient(180deg, ${config.highlightColor} 0%, ${hlColorDarkened} 100%) !important;*/
            }
            
            .playback-chapter-item.active {
                background-color: ${hlColorWoTrans}60 !important;
            }
        `);

        backgroundColor = tinycolor(config.backgroundColor);
        if (backgroundColor.isDark()) {
            $('#playback-controls').addClass('dark-mode');
            $('.reader-container-wrapper').addClass('dark-mode');
        } else {
            $('#playback-controls').removeClass('dark-mode');
            $('.reader-container-wrapper').removeClass('dark-mode');
        }
    },

    clampFontWeight(value) {
        return Math.min(Math.max(parseInt(value) || 0, 0), ORATOR_FONT_WEIGHT_MAX);
    },

    updateFontWeightLabel() {
        const weight = this.clampFontWeight(this.$fontWeight.val());
        this.$fontWeight.parent().find('span').text(weight === 0 ? 'Off' : weight);
    },

    darkenHex(hex, amount = 20) {
        // Remove hash if present
        hex = hex.replace(/^#/, '');

        // Parse r, g, b, and a (default alpha to FF if not present)
        let r = parseInt(hex.substring(0, 2), 16);
        let g = parseInt(hex.substring(2, 4), 16);
        let b = parseInt(hex.substring(4, 6), 16);
        let a = hex.length === 8 ? hex.substring(6, 8) : '';

        // Apply darkening and clamp between 0 and 255
        const darken = (val) => Math.max(0, val - amount).toString(16).padStart(2, '0');

        return `#${darken(r)}${darken(g)}${darken(b)}${a}`;
    },

    async addCustomFont(file) {
        return CustomFontService.addFont(file);
    },

    async removeCustomFont(name) {
        return CustomFontService.removeFont(name);
    }

}