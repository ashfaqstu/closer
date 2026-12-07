# Closer: laptop speech for testing in Lens Studio without sign-in.
#
# Uses Windows' built-in offline speech recognizer (System.Speech, no internet)
# on the default microphone, and serves the latest text at
#   http://localhost:8765/speech  ->  {"seq":N,"text":"...","live":"...","conf":0-1,"pseq":M,"partial":"...","lvi":K,"levels":[0-100,...]}
# Every finished phrase is passed on with its confidence (even unsure ones): the Lens shows it as
# "Heard: ..." and only registers it when the wearer confirms, so nothing is dropped and nothing is guessed.
# live = the last live guess shown while speaking: the final often re-decides to a different, shorter phrase,
# and the wearer has already seen (and judged) the live one.
# (levels = the last microphone loudness samples, for the live waveform; lvi counts all samples so far).
# The Lens (SignCheckController, useLaptopSpeech = true) polls it on your turn.
#
# Run: double-click start-local-speech.cmd (or: powershell -ExecutionPolicy Bypass -File LocalSpeech.ps1)
# Stop: close the window or press Ctrl+C.

param([int]$Port = 8765)

# Phrase bank (Assets/Scripts/CloserCore/data/phraseBank.ts) plus the demo names:
# recognised more reliably than free dictation, which still runs for anything else.
$phrases = @(
  "hello", "thank you", "please", "can you help me", "please repeat", "please sign slowly",
  "nice to meet you", "my name is Rafi", "my name is Maya", "yes", "no", "sorry",
  "do you understand", "goodbye",
  # everyday sentences, so they are recognised whole instead of as low-confidence dictation
  "how are you", "what is your name", "nice to see you", "see you later", "good morning",
  "I like coffee", "where is the bathroom", "I am fine", "thank you very much",
  # controls (handled by the Lens, not signed): hand over the turn / next step
  "finish", "I'm done", "your turn", "over to you", "next", "next sign", "done signing", "done", "skip",
  # confirm / redo what was heard
  "sign it", "confirm", "say again", "cancel"
)

$code = @"
using System;
using System.Globalization;
using System.Net;
using System.Speech.Recognition;
using System.Text;
using System.Threading;

public static class CloserLocalSpeech {
    static readonly object Gate = new object();
    static int seq = 0, pseq = 0;
    static string text = "", partial = "";
    static float conf = 0;
    static string live = "";
    static readonly int[] lv = new int[64];
    static int lvi = 0;

    static string Esc(string s) {
        var sb = new StringBuilder();
        foreach (char c in s) {
            if (c == '"' || c == '\\') sb.Append('\\').Append(c);
            else if (c < ' ') sb.Append(' ');
            else sb.Append(c);
        }
        return sb.ToString();
    }

    public static void Run(int port, string[] phrases) {
        SpeechRecognitionEngine eng;
        try { eng = new SpeechRecognitionEngine(new CultureInfo("en-US")); }
        catch (Exception) { eng = new SpeechRecognitionEngine(); }
        Console.WriteLine("Recognizer: " + eng.RecognizerInfo.Name + " (" + eng.RecognizerInfo.Culture + ")");

        var gb = new GrammarBuilder(new Choices(phrases));
        gb.Culture = eng.RecognizerInfo.Culture;
        var phraseGrammar = new Grammar(gb);
        phraseGrammar.Name = "phrases";
        phraseGrammar.Priority = 1;
        eng.LoadGrammar(phraseGrammar);
        var dictation = new DictationGrammar();
        dictation.Name = "dictation";
        dictation.Weight = 0.6f;
        eng.LoadGrammar(dictation);
        eng.SetInputToDefaultAudioDevice();

        eng.SpeechHypothesized += (s, e) => { lock (Gate) { partial = e.Result.Text; pseq++; } };
        eng.AudioLevelUpdated += (s, e) => { lock (Gate) { lv[lvi % lv.Length] = e.AudioLevel; lvi++; } };
        eng.SpeechRecognized += (s, e) => {
            string info = "[" + e.Result.Grammar.Name + ", confidence " + e.Result.Confidence.ToString("0.00") + "]";
            lock (Gate) { live = partial; text = e.Result.Text; conf = e.Result.Confidence; seq++; partial = ""; }
            Console.WriteLine("heard: " + e.Result.Text + "  " + info);
        };
        // Rejected = the recognizer wasn't sure. Pass the best guess on anyway (marked unsure); the wearer confirms it.
        eng.SpeechRecognitionRejected += (s, e) => {
            if (e.Result == null || string.IsNullOrEmpty(e.Result.Text)) return;
            lock (Gate) { live = partial; text = e.Result.Text; conf = e.Result.Confidence; seq++; partial = ""; }
            Console.WriteLine("heard (unsure): " + e.Result.Text + "  [confidence " + e.Result.Confidence.ToString("0.00") + "]");
        };
        eng.RecognizeAsync(RecognizeMode.Multiple);

        // Watchdog: when Lens Studio restarts the Lens it can take the microphone, and the audio stream
        // stops silently (no more level updates). Reconnect to the default microphone when that happens.
        var dog = new Thread(() => {
            int last = -1, still = 0;
            while (true) {
                Thread.Sleep(1000);
                int now; lock (Gate) { now = lvi; }
                still = now == last ? still + 1 : 0;
                last = now;
                if (still < 3) continue;
                still = 0;
                try {
                    eng.RecognizeAsyncCancel();
                    Thread.Sleep(400);
                    eng.SetInputToDefaultAudioDevice();
                    eng.RecognizeAsync(RecognizeMode.Multiple);
                    Console.WriteLine("mic: audio had stopped, reconnected");
                } catch (Exception ex) {
                    Console.WriteLine("mic: reconnect failed, retrying (" + ex.Message + ")");
                }
            }
        });
        dog.IsBackground = true;
        dog.Start();

        var http = new HttpListener();
        http.Prefixes.Add("http://localhost:" + port + "/");
        http.Start();
        Console.WriteLine("Listening on the default microphone. Serving http://localhost:" + port + "/speech");
        Console.WriteLine("Speak on YOUR TURN in the Lens. Close this window to stop.");

        while (true) {
            HttpListenerContext ctx = http.GetContext();
            string body;
            lock (Gate) {
                var lvs = new StringBuilder();
                int n = Math.Min(32, lvi);
                for (int i = lvi - n; i < lvi; i++) { if (lvs.Length > 0) lvs.Append(','); lvs.Append(lv[i % lv.Length]); }
                body = "{\"seq\":" + seq + ",\"text\":\"" + Esc(text) + "\",\"live\":\"" + Esc(live) + "\",\"conf\":" + conf.ToString("0.00", CultureInfo.InvariantCulture) + ",\"pseq\":" + pseq + ",\"partial\":\"" + Esc(partial) + "\",\"lvi\":" + lvi + ",\"levels\":[" + lvs + "]}";
            }
            byte[] bytes = Encoding.UTF8.GetBytes(body);
            ctx.Response.ContentType = "application/json";
            ctx.Response.AddHeader("Access-Control-Allow-Origin", "*");
            ctx.Response.ContentLength64 = bytes.Length;
            ctx.Response.OutputStream.Write(bytes, 0, bytes.Length);
            ctx.Response.OutputStream.Close();
        }
    }
}
"@

Add-Type -AssemblyName System.Speech
Add-Type -TypeDefinition $code -ReferencedAssemblies System.Speech, System.Net, System.Xml -Language CSharp
Write-Host "Closer laptop speech - port $Port"
[CloserLocalSpeech]::Run($Port, [string[]]$phrases)
