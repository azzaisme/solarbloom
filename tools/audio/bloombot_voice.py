#!/usr/bin/env python3
"""
Bloombot's voice: its little chirps, trills and noises, generated with ElevenLabs' sound effects (the owner asked,
21 Dec 2026: "Bloombot needs happy little chirps and noises throughout the game ... use Elevenlabs to generate some
sounds (enough that players won't get tired of hearing them)").

Each set below is one kind of sound Bloombot makes (src/audio/BotVoice.ts says when it makes it). Every take is its
own generation from one of the set's prompts, so no two takes are the same sound. Takes land as raw masters in
assets/raw/audio/voice/bloombot/<set>-NN.mp3; tools/audio/bake.py trims, levels and encodes them into
assets/audio/voice/bloombot/<set>-NN.ogg, and tools/audio/manifest.py records where they came from.

    python tools/audio/bloombot_voice.py            every take still missing
    python tools/audio/bloombot_voice.py happy      only that set's missing takes
    python tools/audio/bloombot_voice.py --again happy-03   make one take again

Needs ELEVENLABS_API_KEY in the environment (the owner's plan, which covers commercial use).
"""
import json
import os
import sys
import time
import urllib.error
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
RAW = os.path.join(ROOT, 'assets', 'raw', 'audio', 'voice', 'bloombot')
API = 'https://api.elevenlabs.io/v1/sound-generation'

# What every take shares: the little robot, and how it is recorded. (No names of real characters or games: only what
# the sound is.) A first try that described a "warm synthesised voice" came back as one flat hum: the model needs the
# sounds themselves named (beeps, chirps, whistles, which way the pitch goes).
WHO = 'Tiny cute robot'
TAKE = 'short bubbly synth chirps, bird-like electronic tweets, cartoon video game character, dry, close, clean, no music, no words'

# set → (seconds, how many takes, prompts: each take uses the next prompt round the list)
SETS = {
    'happy': (1.0, 8, [
        'says a happy "beep-boop!" with rising pitch',
        'gives a cheerful little double chirp that bounces up at the end',
        'chirps happily: three quick bright bleeps going up',
        'makes a contented burbling "bwee-doo" chirp, pleased with itself',
    ]),
    'trill': (1.3, 6, [
        'trills with delight: a fast run of rising whistles and chirps',
        'does an excited warbling trill, whistles fluttering up and down, thrilled',
        'lets out a proud sparkly trill of little beeps climbing up the scale',
    ]),
    'question': (0.9, 6, [
        'asks a curious "hm?" with one soft chirp that bends up at the end',
        'makes an inquisitive two-note beep rising like a question, "boo-dee?"',
        'gives a puzzled curious burble ending on a high questioning whistle',
    ]),
    'hello': (0.9, 5, [
        'chirps a bright "hi!": two quick happy whistles, friendly greeting',
        'gives an eager little hello warble, bright bleeps, welcoming',
    ]),
    'effort': (0.8, 6, [
        'grunts with effort, a low beep then a high squeak, "hup!"',
        'makes a little straining squeezed bleep as it lifts something heavy',
        'gives a quick springy "hop!" chirp as it jumps',
    ]),
    'gasp': (0.7, 4, [
        'gasps in surprise: a sharp little rising squeak, startled but not scared',
        'goes "oh!": a short surprised bleep that jumps up in pitch',
    ]),
    'coo': (1.2, 5, [
        'coos contentedly: a low soft gentle warble, calm and happy',
        'hums a sleepy-happy little falling whistle, cosy and relaxed',
        'sighs dreamily with soft low warbling beeps, content',
    ]),
    'sleepy': (1.4, 4, [
        'yawns sleepily: a slow beep that droops down in pitch and fades out',
        'makes a drowsy powering-down murmur, a soft falling warble',
    ]),
    'worried': (1.0, 4, [
        'warbles worriedly, a wobbly whistle sliding down, anxious but cute',
        'whimpers with an uneasy beep that dips low, a little sad',
    ]),
    'giggle': (1.0, 5, [
        'giggles: quick bubbly bouncing beeps, playful and silly',
        'laughs when tickled, a run of squeaky chirps going up and down',
    ]),
    # long takes of chatter, cut into single chirps by the bake (its "calls" cut): the everyday sounds of it
    # pottering about, so the commonest sound has the most takes
    'chatter': (6.0, 4, [
        'chirping happily to itself while it works, quick high-pitched bird-like electronic tweets, bleeps and whistles with pauses between',
        'chattering cheerfully, little burbling beeps and rising whistles with short pauses, busy and content',
    ]),
}


def prompt(name, i):
    prompts = SETS[name][2]
    return f'{WHO} {prompts[i % len(prompts)]}, {TAKE}.'


def take(name, i, again=False):
    os.makedirs(RAW, exist_ok=True)
    out = os.path.join(RAW, f'{name}-{i + 1:02d}.mp3')
    if os.path.exists(out) and not again:
        return False
    key = os.environ.get('ELEVENLABS_API_KEY')
    if not key:
        sys.exit('ELEVENLABS_API_KEY is not set')
    seconds = SETS[name][0]
    body = json.dumps({'text': prompt(name, i), 'duration_seconds': seconds, 'prompt_influence': 0.7}).encode()
    for attempt in range(4):
        req = urllib.request.Request(API, data=body, method='POST', headers={'xi-api-key': key, 'Content-Type': 'application/json', 'Accept': 'audio/mpeg'})
        try:
            with urllib.request.urlopen(req, timeout=120) as r:
                data = r.read()
            break
        except urllib.error.HTTPError as e:
            msg = e.read().decode(errors='replace')[:300]
            if e.code in (429, 500, 502, 503) and attempt < 3:
                time.sleep(4 * (attempt + 1))
                continue
            sys.exit(f'{name}-{i + 1:02d}: ElevenLabs said {e.code}: {msg}')
    with open(out, 'wb') as f:
        f.write(data)
    # the prompt it was made from, beside it (the manifest's provenance)
    with open(out[:-4] + '.txt', 'w', encoding='utf-8') as f:
        f.write(prompt(name, i) + '\n')
    print(f'{name}-{i + 1:02d}  {len(data) // 1024} KB')
    return True


def main(args):
    if args[:1] == ['--again']:
        for t in args[1:]:
            name, n = t.rsplit('-', 1)
            take(name, int(n) - 1, again=True)
        return
    names = args or list(SETS)
    for name in names:
        for i in range(SETS[name][1]):
            take(name, i)


if __name__ == '__main__':
    main(sys.argv[1:])
