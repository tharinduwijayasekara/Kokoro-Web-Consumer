const DEFAULT_ORATOR_JSON = {
    orator: {
        config: {
            ttsUrl: "https://kokoro.orator-audio.com/v1/audio/speech",
            voice: "af_heart(1)+af_aoede(1)+af_sky(1)",
            speed: 1.1,
            pitch: 1.0,
            replacements: [],
            customFonts: [],
            fontFamily: "Crimson Pro",
            fontSize: 12,
            lineHeight: 16,
            letterSpacing: 0,
            fontWeight: 5,
            fontColor: "#CACACA",
            highlightColor: "#226622",
            backgroundColor: "#121212",
            libraryView: 'list',
            showNewsInLibrary: false,

        },
        reading: {
            bookId: "chapterid::paragraphid::book-progress-percent"
        },
        currentlyReading: '',
        timers: {
            bookId: 0
        }
    }
};

const DEFAULT_KOKORO_URL = 'https://kokoro.orator-audio.com/v1/audio/speech';

// Public Kokoro-FastAPI demo Space (remsky/FastKoko). Same build as our own
// instance, so it shares KOKORO_VOICES, the blend syntax and the payload shape.
const DEFAULT_KOKORO_PUBLIC_URL = 'https://remsky-fastkoko.hf.space/v1/audio/speech';

// Endpoints that speak Kokoro-FastAPI, for anything that needs "is this Kokoro?"
// rather than "is this our Kokoro?".
const KOKORO_FAMILY_URLS = [DEFAULT_KOKORO_URL, DEFAULT_KOKORO_PUBLIC_URL];

const DEFAULT_EDGE_TTS_URL = 'https://kokoroapp.orator-audio.com/edgetts/v1/audio/speech'

const KOKORO_VOICES = [
    "af_heart",
    "af_alloy",
    "af_aoede",
    "af_bella",
    "af_jessica",
    "af_kore",
    "af_nicole",
    "af_nova",
    "af_river",
    "af_sarah",
    "af_jadzia",
    "af_sky",
    "am_adam",
    "am_echo",
    "am_eric",
    "am_fenrir",
    "am_liam",
    "am_michael",
    "am_onyx",
    "am_puck",
    "am_santa",
    "bf_alice",
    "bf_emma",
    "bf_lily",
    "bm_daniel",
    "bm_fable",
    "bm_george",
    "bm_lewis"
];

const EDGETTS_VOICES = [
    'en-AU-NatashaNeural',
    'en-AU-WilliamNeural',
    'en-CA-ClaraNeural',
    'en-CA-LiamNeural',
    'en-GB-LibbyNeural',
    'en-GB-MaisieNeural',
    'en-GB-RyanNeural',
    'en-GB-SoniaNeural',
    'en-GB-ThomasNeural',
    'en-HK-SamNeural',
    'en-HK-YanNeural',
    'en-IE-ConnorNeural',
    'en-IE-EmilyNeural',
    'en-IN-NeerjaExpressiveNeural',
    'en-IN-NeerjaNeural',
    'en-IN-PrabhatNeural',
    'en-KE-AsiliaNeural',
    'en-KE-ChilembaNeural',
    'en-NG-AbeoNeural',
    'en-NG-EzinneNeural',
    'en-NZ-MitchellNeural',
    'en-NZ-MollyNeural',
    'en-PH-JamesNeural',
    'en-PH-RosaNeural',
    'en-SG-LunaNeural',
    'en-SG-WayneNeural',
    'en-TZ-ElimuNeural',
    'en-TZ-ImaniNeural',
    'en-US-AnaNeural',
    'en-US-AndrewMultilingualNeural',
    'en-US-AndrewNeural',
    'en-US-AriaNeural',
    'en-US-AvaMultilingualNeural',
    'en-US-AvaNeural',
    'en-US-BrianMultilingualNeural',
    'en-US-BrianNeural',
    'en-US-ChristopherNeural',
    'en-US-EmmaMultilingualNeural',
    'en-US-EmmaNeural',
    'en-US-EricNeural',
    'en-US-GuyNeural',
    'en-US-JennyNeural',
    'en-US-MichelleNeural',
    'en-US-RogerNeural',
    'en-US-SteffanNeural',
    'en-ZA-LeahNeural',
    'en-ZA-LukeNeural'
];

const DEFAULT_POCKET_TTS_URL = 'https://pockettts.orator-audio.com/v1/audio/speech';

const POCKET_TTS_VOICES = [
    '000_AndySerkis.wav',
    '000_AngieBlanc.wav',
    '000_Bella.wav',
    '000_BenCumberbatch.wav',
    '000_DanielRadcliffe.wav',
    '000_EmmaWatson.wav',
    '000_GeraltOfRivia01.wav',
    '000_HenryCavill.wav',
    '000_JeremyClarkson.wav',
    '000_MartinFreeman.wav',
    '000_MeganFox.wav',
    '000_RichardHammond.wav',
    '000_Sarah.wav',
    // Kyutai built-in voices (pocket-tts 4.x). English unless noted.
    'alba',
    'anna',
    'azelma',
    'bill_boerst',
    'caro_davy',
    'charles',
    'cosette',
    'eponine',
    'eve',
    'fantine',
    'george',
    'jane',
    'javert',
    'jean',
    'marius',
    'mary',
    'michael',
    'paul',
    'peter_yearsley',
    'stuart_bell',
    'vera',
    'daan',      // Dutch
    'estelle',   // French
    'giovanni',  // Italian
    'juergen',   // German
    'lola',      // Spanish
    'rafael'     // Portuguese
];

// Zonos runs on the user's PC and is reached through the orator API, which requires login.
// DEFAULT_ZONOS_URL is only the key stored for this engine; requests go to the API.
const DEFAULT_ZONOS_URL = 'https://zonos.orator-audio.com/v1/audio/speech';
const ZONOS_MODEL = 'zonos3';
const ZONOS_VOICE = 'default_de4d191ca7574982';

// Supertonic 3 runs on the docker host and is reached through the orator API, which requires login.
// DEFAULT_SUPERTONIC_URL is only the key stored for this engine; requests go to the API.
const DEFAULT_SUPERTONIC_URL = 'https://supertonic.orator-audio.com/v1/audio/speech';
const SUPERTONIC_MODEL = 'tts-1';

// Display name => Supertonic preset voice id
const SUPERTONIC_VOICES = {
    'Alloy (F, calm, clear)': 'alloy',
    'Nova (F, bright, professional)': 'nova',
    'Shimmer (F, soft, expressive)': 'shimmer',
    'Ash (F, energetic, versatile)': 'ash',
    'Ballad (F, melodic, smooth)': 'ballad',
    'Coral (F, airy, warm)': 'coral',
    'Marin (F, gentle, natural)': 'marin',
    'Echo (M, lively, upbeat)': 'echo',
    'Fable (M, warm, narrative)': 'fable',
    'Onyx (M, deep, authoritative)': 'onyx',
    'Cedar (M, measured, resonant)': 'cedar',
    'Sage (M, calm, steady)': 'sage',
    'Verse (M, dynamic, dramatic)': 'verse',
};

const DEFAULT_FISH_AUDIO_URL = 'https://api.fish.audio/v1/tts';

const FISH_AUDIO_VOICES = {
    'Sarah': '933563129e564b19a115bedd57b7406a',
    'Emma Watson': '2d1837332dc94252beeccbc6f620828e',
    'Hannah': 'cde85802e4d645bfa3add12ce38a726d', //hamid ^^^^^
    'Natalie': '836513f294d64aec8403226e69268b1b', //storytelling voice ^^^^^
    'Jezza': 'e98dd98153e24292817088f606fcb63c',
    'Hamster': '26ef7910d9404a53be2e305677d51551',
    'Capn Slo': '441f12216cc54d7fadef5844aaa0366f',
    'Benedict': 'b6382ed446ea432686b024a15256f117',
    'Zendaya': '158f6b9781b746ec8c334d9730d302f1',
    'Abby': 'f07da9e6f9d94bbfb0b626592a636422',
    'Jack Sparrow': '0d44f32bfe214df7a11a1d73414040fd',
    'Sigourney': '86513b4695644e7ea4f720a5d5ea7abb'
};

const ORATOR_MESSAGES = [
    "Clearing throat like starting a romance.",
    "Sipping tea before the plot thickens.",
    "Practicing dramatic page-turn gestures.",
    "Arguing with characters over bad decisions.",
    "Warming up with sassy tongue twisters.",
    "Adjusting chair like it’s a royal throne.",
    "Humming theme music for the heroine.",
    "Sipping coffee before the next cliffhanger.",
    "Testing microphone with fake gasps at plot twist.",
    "Reading love letter like Shakespeare wrote it.",
    "Polishing invisible crown before narrating.",
    "Whispering sweet prologue lines to microphone.",
    "Practicing villain laugh for steamy scene.",
    "Flexing jaw for long romantic monologues.",
    "Naming each chapter like an old flame.",
    "Rehearsing “Chapter One” with sultry tone.",
    "Battling squeaky chair before dramatic reveal.",
    "Negotiating with stomach before big scene.",
    "Adjusting mic stand like stage lighting.",
    "Shaking hands with the pop filter.",
    "Taking deep breath before the plot explodes.",
    "Asking self for most alluring narrator voice.",
    "Checking if voice drips with mystery.",
    "Stretching mouth for rapid-fire dialogue.",
    "Channeling inner Shakespeare for forbidden romance.",
    "Reading aloud to imaginary book club.",
    "Whispering like a delicious secret in chapter two.",
    "Hyping self up for dramatic finale.",
    "Pretending microphone is the romantic lead.",
    "Imagining applause after epic ending.",
    "Playing air guitar to audiobook soundtrack.",
    "Glaring at script for sneaky typos.",
    "Practicing crying for tragic last chapter.",
    "Reading with royal British fairy-tale flair.",
    "Trying cowboy drawl for Western romance.",
    "Arguing with reflection over character choices.",
    "Checking if voice can still seduce the plot.",
    "Pacing like a ghost in chapter twelve.",
    "Chuckling wickedly before romantic plot twist.",
    "Sipping water like it’s enchanted potion.",
    "Reading sentence backward for secret clue.",
    "Testing mic with dramatic book title.",
    "Narrating own life like epic novel.",
    "Overpronouncing for maximum audiobook drama.",
    "Attempting French accent for Paris love story.",
    "Reading script upside down confidently.",
    "Giving microphone a stern narrator warning.",
    "Imagining award for most addictive voice.",
    "Whispering too deliciously for the mystery chapter.",
    "Preparing for marathon chapter with no breaks."
];

const ORATOR_FONT_FILES = [
    'ACaslonPro',
    'AGaramondPro+Italic',
    'AmazonEmber+Italic',
    'Apollo+Italic',
    'Athelas+Italic',
    'Bookerly+Italic',
    'BradleyHand',
    'Georgia+Italic',
    'Helvetica+Italic',
    'Inter+Italic',
    'OneplusSlate',
    'ProductSans',
    'SamsungOne',
    'SamsungSans',
    'SanFrancisco',
];

const ORATOR_FONTS = [
    'system-ui',
    'ACaslonPro',
    'AGaramondPro',
    "Akaya Kanadaka",
    'AmazonEmber',
    'Apollo',
    'Athelas',
    'Bookerly',
    "BradleyHand",
    "Cabin Condensed",
    "Crimson Pro",
    "EB Garamond",
    'Georgia',
    "Google Sans",
    "Handlee",
    'Helvetica',
    'Inter',
    "Libre Baskerville",
    "Libre Caslon Text",
    'OneplusSlate',
    'ProductSans',
    "Radley",
    "Roboto",
    'SamsungOne',
    'SamsungSans',
    'SanFrancisco',
];

// Font Weight slider: steps 0 (off) to ORATOR_FONT_WEIGHT_MAX, each adding this much -webkit-text-stroke in em
const ORATOR_FONT_WEIGHT_MAX = 10;
const ORATOR_FONT_WEIGHT_STEP_EM = 0.005;

const ORATOR_P_CONTD ="##::##::ATTACH_TO_PREV_SPAN::##::##";
const ORATOR_IMAGE_MARKER_PREFIX = '[--ORATOR-READER-IMG-URL--]: ';

const SPINAL_WARNING = [
    "Dear Reader",
    "During the import process for this book I was not able to find any information on chapter sorting.",
    "I have done my best to judge the order, but I may make mistakes.",
    "And as I do not wish for you to jump straight into what might possibly be the final chapter in the book, and to spoilers galore.",
    "I humbly invite you to double-check the chapter order by pressing the chapters button (the one furthest away on the left of the play button).",
    "Warmest regards, and all my love from The Orator Developer, from Sri Lanka!"
];

const LIBRARY_CURRENT_READ_TITLES = [
    // The BookTok / Gen-Z Aesthetic
    "Currently Reading",
    "In My Reading Era",
    "Current Obsession",
    "POV: You're finishing this",
    "The Current Vibe",
    "Reading Status: Hooked",

    // Emotional / Cozy
    "Back into the story...",
    "Where we left off",
    "Your current escape",
    "Snuggled up with...",
    "Lost in the plot",
    "A masterpiece in progress",

    // High-Energy / Addictive
    "Just one more chapter...",
    "Still obsessed",
    "The one you can't stop",
    "Can't put this down",
    "Main Character Energy",

    // Minimalist / Clean
    "Now Playing",
    "Continue Listening",
    "Current Read",

    "Ah! Temptation!",
    "Always forward, always down...",
    "One does not simply not read another chapter"
];

const DEFAULT_REPLACEMENTS = {
    'breathed': "breethed",
    "**##": "'",
    "##**": "'",
    "\n\n": " [pause:0.1s] ",
};

const TEXT_INPUT_AUTHOR = 'You';

const CURRENT_VERSION = 69;
const INVALIDATE_AUDIOS_GENERATED_AFTER = 1774155893945;

const DEFAULT_BOOK_COVER = 'images/default-cover-2.jpg';