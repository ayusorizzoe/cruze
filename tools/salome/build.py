"""Rebuild the Salome conversation markup from tools/salome/conversations.py.

Usage (from the repository root):  python3 tools/salome/build.py

Rewrites only the regions between these markers:
  pages/salome/salomeRoom.html   <!-- build:thread-list -->  ...  <!-- /build:thread-list -->
                                 <!-- build:threads -->      ...  <!-- /build:threads -->
  pages/salome/salome.html       <!-- build:excerpts -->     ...  <!-- /build:excerpts -->
Photographs (attachments and avatars) come from the registry in scripts/salome.js; after rebuilding,
check() confirms every registered photograph is on a page with the registry's dimensions and alt text.
No dependencies beyond the Python standard library.
"""
import html, json, os, re, sys
sys.dont_write_bytecode = True  # no __pycache__ folder in the repository

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, HERE)
from conversations import CONVERSATIONS, EXCERPTS, REACTIONS  # noqa: E402

PEOPLE = {'Tonya': 'tonya', 'Rob': 'rob', 'Grace': 'grace', 'Milo': 'milo', 'Sophie': 'sophie', 'Ulises': 'ulises'}

# Words inside a message that link somewhere, without changing the text: (conversation, message index, word, href)
LINKS = [('festival-documentation', 39, 'here', 'salomeProjects.html#low-tide')]

# Photographs: read from the registry in scripts/salome.js (the block between /* assets:begin */ and /* assets:end */).
def load_assets():
    with open(os.path.join(ROOT, 'scripts', 'salome.js'), encoding='utf-8') as f:
        js = f.read()
    return json.loads(js.split('/* assets:begin */', 1)[1].split('/* assets:end */', 1)[0])


ASSETS = load_assets()
MEDIA = '../../media/'
PORTRAIT_OF = {'tonya': 'SAL-P01', 'rob': 'SAL-P02', 'grace': 'SAL-P03', 'milo': 'SAL-P04', 'sophie': 'SAL-P05', 'ulises': 'SAL-P06'}

# Message attachments (5th field of a message in conversations.py): key -> (asset, kind, publication)
#   photo: a photograph posted straight into the conversation
#   link:  a shared article's preview card: publication name, then the article's preview image
#          (the ZMZ article itself, its headline, description and address, are not written yet; none is shown)
ATTACHMENTS = {
    'upstairs': ('SAL-A01', 'photo', None),
    'outside': ('SAL-B01', 'photo', None),
    'zmz': ('SAL-A02', 'link', 'ZMZ'),
}
ATTACH_SIZES = '(max-width: 520px) calc(100vw - 84px), 440px'


def img(aid, sizes=None, loading='lazy', extra=''):
    """The <img> for a registered photograph: one full-size file per photograph (resized copies archived
    2026-12-03; `sizes` is no longer used). build.py's check() expects the same attributes on the hand-written pages."""
    a = ASSETS[aid]
    return (f'<img src="{MEDIA}{a["file"]}.jpeg" '
            f'width="{a["w"]}" height="{a["h"]}" alt="{html.escape(a["alt"])}" loading="{loading}" decoding="async"{extra}>')


def attachment(key):
    aid, kind, publication = ATTACHMENTS[key]
    if kind == 'link':
        return (f'<figure class="rm-attach rm-attach--link" data-asset="{aid}">'
                f'<figcaption class="rm-attach__site"><span class="rm-vh">shared article from </span>{esc(publication)}</figcaption>'
                f'{img(aid, ATTACH_SIZES)}</figure>')
    return f'<figure class="rm-attach rm-attach--{kind}" data-asset="{aid}">{img(aid, ATTACH_SIZES)}</figure>'


def esc(s):
    return html.escape(s, quote=False)


def clock(hm):
    h, m = map(int, hm.split(':'))
    return f"{h % 12 or 12}:{m:02d} {'am' if h < 12 else 'pm'}"


def mins(hm):
    h, m = map(int, hm.split(':'))
    return h * 60 + m


def text_html(t, cid=None, i=None):
    out = esc(t)
    for lc, li, word, href in LINKS:
        if lc == cid and li == i:
            out = re.sub(r'\b%s\b' % re.escape(word), f'<a class="rm-inline" href="{href}">{word}</a>', out, count=1)
    return re.sub(r'@(\w+)', lambda m: f'<span class="rm-mention">@{m.group(1)}</span>', out)


def volume(t):
    """Presentation class for a message's emotional volume; the text itself is never changed.
    'loud'  : every letter is uppercase and there are at least two letters (GRACE????, THANK YOU GRACEEEE).
    'emoji' : the message is only emoji (😭😭😭😭, 🥹)."""
    letters = [c for c in t if c.isalpha()]
    if len(letters) >= 2 and all(c.isupper() for c in letters):
        return 'loud'
    stripped = t.replace(' ', '').replace('\u200d', '').replace('\ufe0f', '')
    if stripped and all(ord(c) >= 0x1F000 or 0x2600 <= ord(c) <= 0x27BF for c in stripped):
        return 'emoji'
    return ''


# Effect for loud messages (presentation only). Overrides: (conversation, message index) -> 'loud' | 'slam' | 'echo'
EFFECT_OVERRIDES = {}
NAMES = {'TONYA', 'ROB', 'GRACE', 'MILO', 'SOPHIE', 'ULISES', 'ULI'}


def effect(t, cid=None, i=None):
    """slam: a shouted name (GRACE????). echo: shouted laughter (HAHAHA, LMFAOOOO). loud: every other shout."""
    if (cid, i) in EFFECT_OVERRIDES:
        return EFFECT_OVERRIDES[(cid, i)]
    word = re.sub(r'[^A-Z]', '', t)
    if word in NAMES:
        return 'slam'
    if re.fullmatch(r'(HA)+H?|L+M+F+A+O+|LOL+', word):
        return 'echo'
    return 'loud'


def reactions(cid, txt):
    """Read-only reaction chips: emoji and count; names on hover and for screen readers."""
    items = REACTIONS.get((cid, txt))
    if not items:
        return ''
    chips = []
    for emoji, people in items:
        names = ' and '.join([', '.join(people[:-1]), people[-1]]) if len(people) > 1 else people[0]
        chips.append(f'<span class="rm-react" title="{esc(names)}"><span aria-hidden="true">{emoji} <span class="rm-react__n">{len(people)}</span></span>'
                     f'<span class="rm-vh">{emoji} from {esc(names)}</span></span>')
    return f'<p class="rm-reacts"><span class="rm-vh">reactions: </span>{"".join(chips)}</p>'


def avatar(name):
    person = PEOPLE.get(name, name.lower())
    aid = PORTRAIT_OF.get(person)
    if not aid:
        return f'<span class="rm-av" data-person="{person}" aria-hidden="true">{name[0]}</span>'
    a = ASSETS[aid]
    h = round(a['h'] * 120 / a['w'])
    return (f'<span class="rm-av is-photo" data-person="{person}" aria-hidden="true">'
            f'<img src="{MEDIA}{a["file"]}.jpeg" width="120" height="{h}" alt="" loading="lazy" decoding="async"></span>')


def render(conv, rng=None, interactive=True):
    cid = conv['id']
    iso, long_day, _ = conv['day']
    msgs = conv['msgs']
    first = {}
    for i, m in enumerate(msgs):
        first.setdefault((m[0], m[2]), i)
    lo, hi = rng if rng else (0, len(msgs) - 1)
    out = [f'<li class="rm-day"><time datetime="{iso}">{long_day}</time></li>'] if interactive else []
    prev = None
    for i in range(lo, hi + 1):
        s, t, txt, rep, att = msgs[i]
        start = rep is not None or prev is None or prev[0] != s or mins(t) - mins(prev[1]) > 5
        attrs = (f' id="{cid}-m{i + 1}" data-sent="{iso}T{t}" tabindex="-1"' if interactive
                 else f' data-sent="{iso}T{t}"')
        parts = []
        if start:
            parts.append(avatar(s))
            parts.append(f'<p class="rm-msg__from"><span class="rm-msg__name">{s}</span> '
                         f'<time class="rm-msg__time" datetime="{iso}T{t}">{clock(t)}</time></p>')
        else:
            parts.append(f'<p class="rm-msg__from rm-vh">{s}</p>')
        if rep:
            j = first[rep]
            href = f'#{cid}-m{j + 1}' if interactive else f'salomeRoom.html#{cid}'
            parts.append(f'<a class="rm-quote" href="{href}"><span class="rm-vh">in reply to </span>'
                         f'<span class="rm-quote__from">{rep[0]}</span> <span class="rm-quote__text">{text_html(rep[1])}</span></a>')
        if att == 'zmz':
            parts.append(attachment('zmz'))
        vol = volume(txt)
        tcls = 'rm-msg__text' + (f' rm-msg__text--{vol}' if vol else '')
        fx = f' data-effect="{effect(txt, cid, i)}"' if vol == 'loud' else ''
        parts.append(f'<p class="{tcls}"{fx}>{text_html(txt, cid if interactive else None, i)}</p>')
        if att in ('upstairs', 'outside'):
            parts.append(attachment(att))
        parts.append(reactions(cid, txt))
        out.append(f'<li class="rm-msg{"" if start else " rm-msg--cont"}"{attrs}>' + ''.join(parts) + '</li>')
        prev = (s, t)
    return out


def thread_list():
    ordered = sorted(CONVERSATIONS, key=lambda c: (c['day'][0], c['msgs'][-1][1]), reverse=True)
    items = []
    for c in ordered:
        last = c['msgs'][-1]
        items.append(
            f'<li><a class="rm-nav__link" href="#{c["id"]}"><span class="rm-nav__title"><span class="rm-subject">{esc(c["title"])}</span></span> '
            f'<span class="rm-nav__preview"><span class="rm-nav__who">{last[0]}:</span> {text_html(last[2])}</span> '
            f'<span class="rm-nav__meta">{c["day"][2]} · {len(c["msgs"])} messages</span></a></li>')
    return '\n            '.join(items)


# Secondary visual material shown after a thread (never inside a message). Empty since 2026-12-02: the upper-floor plan was removed (archived).
AFTER = {}


def threads():
    arts = []
    for c in CONVERSATIONS:
        iso, _, short = c['day']
        cid = c['id']
        body = '\n              '.join(render(c))
        after = AFTER.get(cid, '')
        arts.append(f'''      <article class="rm-entry" id="{cid}" data-category="conversations" data-subject="{esc(c["title"])}" aria-labelledby="{cid}-title">
        <div class="rm-entry__main">
          <header class="rm-entry__head">
            <p class="rm-entry__cat">conversations</p>
            <h2 class="rm-entry__title" id="{cid}-title" tabindex="-1"><span class="rm-subject">{esc(c["title"])}</span></h2>
            <p class="rm-entry__meta">started by {c["msgs"][0][0]} · <time datetime="{iso}">{short}</time> · {len(c["msgs"])} messages</p>
          </header>
          <div class="rm-thread">
            <ol class="rm-msgs">
              {body}
            </ol>
          </div>{after}
        </div>
      </article>''')
    return '\n\n'.join(arts)


def excerpts():
    # The whole excerpt opens the conversation: the title link stretches over the card (css/salome.css, LINKS 2026-12-02).
    byid = {c['id']: c for c in CONVERSATIONS}
    out = []
    for cid, a, b in EXCERPTS:
        c = byid[cid]
        lis = '\n            '.join(render(c, rng=(a, b), interactive=False))
        out.append(f'''        <article class="sl-chat" aria-labelledby="sl-chat-{cid}">
          <h3 class="sl-chat__where" id="sl-chat-{cid}"><a href="salomeRoom.html#{cid}"><span class="rm-vh">open the conversation: </span>{esc(c["title"])}</a></h3>
          <ol class="sl-chat__msgs">
            {lis}
          </ol>
        </article>''')
    return '\n'.join(out)


def fill(path, name, content):
    full = os.path.join(ROOT, path)
    s = open(full, encoding='utf-8').read()
    a, b = f'<!-- build:{name} -->', f'<!-- /build:{name} -->'
    if s.count(a) != 1 or s.count(b) != 1:
        sys.exit(f'{path}: markers for "{name}" not found exactly once')
    head, rest = s.split(a)
    _, tail = rest.split(b)
    open(full, 'w', encoding='utf-8').write(f'{head}{a}\n{content}\n{b}{tail}')


def check():
    """Every registered photograph must appear on the Salome pages, and every <img> of a registered file must carry
    the registry's dimensions and alt text (the homepage and projects images are written by hand)."""
    pages = {n: open(os.path.join(ROOT, 'pages/salome', n), encoding='utf-8').read()
             for n in ('salome.html', 'salomeRoom.html', 'salomeProjects.html')}
    by_file = {a['file']: (aid, a) for aid, a in ASSETS.items()}
    seen, problems = set(), []
    for name, page in pages.items():
        for tag in re.findall(r'<img\b[^>]*>', page):
            m = re.search(r'src="\.\./\.\./media/([a-z0-9-]+)\.jpeg"', tag)
            if not m or m.group(1) not in by_file:
                continue
            aid, a = by_file[m.group(1)]
            if 'width="120"' in tag and 'alt=""' in tag:
                continue  # room avatar
            seen.add(aid)
            want = (f'width="{a["w"]}"', f'height="{a["h"]}"', f'alt="{html.escape(a["alt"])}"')
            problems += [f'{name}: {aid} missing {w}' for w in want if w not in tag]
            for f in re.findall(r'\.\./\.\./media/([^ ",]+)', tag):
                if not os.path.exists(os.path.join(ROOT, 'media', f)):
                    problems.append(f'{name}: {aid} file not found: {f}')
        for ph in re.findall(r'class="(?:[^"]*\s)?sl-ph(?:\s[^"]*)?"[^>]*data-asset="(SAL-[^"]+)"', page):
            problems.append(f'{name}: placeholder still shown for {ph}')
    problems += [f'{aid} not used on any page' for aid in ASSETS if aid not in seen]
    if problems:
        sys.exit('Photograph check failed:\n  ' + '\n  '.join(problems))
    print('Photographs checked:', len(seen), 'of', len(ASSETS), 'registered, all with matching dimensions and alt text')


if __name__ == '__main__':
    fill('pages/salome/salomeRoom.html', 'thread-list', '            ' + thread_list())
    fill('pages/salome/salomeRoom.html', 'threads', threads())
    fill('pages/salome/salome.html', 'excerpts', excerpts())
    print('Salome conversations rebuilt:', sum(len(c['msgs']) for c in CONVERSATIONS), 'messages in', len(CONVERSATIONS), 'threads')
    check()
