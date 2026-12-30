# يجمع اللعبة في ملف واحد demo/index.html لصفحة التجربة
import pathlib
r = pathlib.Path(__file__).parent
css = (r/'css/samra.css').read_text(encoding='utf-8') + (r/'demo/demo.css').read_text(encoding='utf-8')
js = ''.join((r/f'js/{n}.js').read_text(encoding='utf-8') + '\n' for n in ['core','sound','questions','engine','transport','host-ui','player-ui'])
js += (r/'demo/demo.js').read_text(encoding='utf-8')
html = f'''<!doctype html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>سمرة: تجربة جولة الجرس</title>
<meta name="claude:search" content="لعبة مسابقات رمضانية جماعية اسمها سمرة: شاشة مضيف فيها السؤال والنقاط، وثلاث جوالات لاعبين فيها زر جرس كبير. أول من يضغط الجرس يجاوب، والصح يكسب 100 والغلط ينقص 50. ستايل ليلي كحلي وذهبي مع فوانيس ونجوم، مثل ألعاب الحفلات اللي يلعبها الناس من جوالاتهم.">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Lalezar&family=Tajawal:wght@400;700;800;900&display=swap" rel="stylesheet">
<style>body{{color-scheme:dark}}{css}</style>
</head>
<body>
{(r/'demo/demo.head.html').read_text(encoding='utf-8')}
<script>{js}</script>
</body>
</html>
'''
(r/'demo/index.html').write_text(html, encoding='utf-8')
print('built', len(html))
