"""Study Hub: one command from course.json to every page and PDF, checked.

  python3 -I study_hub.py check course.json            validate + cross-check the content (fast; run it often)
  python3 -I study_hub.py build course.json [options]  build everything into ./build and test it
      --silent        no recording; Claude voices still read it   --topics 3,5   videos for these topics only
      --style 2d      flat cartoon instead of the 3D classroom    --forms 2      tests with Form A and Form B
      --skip-video    everything but the videos

Then create the artifacts (the plan printed at the end says which folder becomes which artifact and which
capabilities each needs), put their URLs in course.json "links", and run build again so every page links to
the others. Voices are cached, so the second build is fast."""
import os, subprocess, sys, time

HERE = os.path.dirname(os.path.abspath(__file__))
S = lambda name: os.path.join(HERE, 'scripts', name)

def run(label, cmd, must=True):
    t0 = time.time()
    print(f'\n== {label}', flush=True)
    r = subprocess.run(cmd, cwd=HERE)
    print(f'   ({time.time() - t0:.0f} s)', flush=True)
    if r.returncode and must:
        sys.exit(f'stopped: {label} failed. Fix the problems above and run again.')
    return r.returncode == 0

def main():
    a = sys.argv[1:]
    if len(a) < 2 or a[0] not in ('check', 'build'): sys.exit(__doc__)
    course = os.path.abspath(a[1]); opt = a[2:]
    py = [sys.executable, '-I']
    run('validate course.json', py + [S('validate.py'), course])
    run('cross-check every number', py + [S('verify.py'), course])
    if a[0] == 'check': return
    b = os.path.join(HERE, 'build')
    forms = ['--forms', opt[opt.index('--forms') + 1]] if '--forms' in opt else []
    run('practice tests + flashcards', py + [S('build_study.py'), course, f'{b}/study'])
    run('topic sheets (infographics)', py + [S('build_sheets.py'), course, f'{b}/sheets'])
    run('printable PDFs', py + [S('build_pdfs.py'), course, b] + forms)
    if '--skip-video' not in opt:
        vopt = [x for x in opt if x in ('--silent',)]
        for k in ('--topics', '--style', '--jobs'):
            if k in opt: vopt += [k, opt[opt.index(k) + 1]]
        run('topic videos (voices are cached per topic)', py + [S('build_video.py'), course, f'{b}/video'] + vopt)
    run('study hub', py + [S('build_hub.py'), course, f'{b}/hub'])
    run('cross-check the built pages', py + [S('verify.py'), course, b])
    ok = run('test: every question version graded right', ['node', S('qa_study.js'), f'{b}/study/index.html'], must=False)
    if os.path.exists(f'{b}/video/index.html'):
        ok &= run('test: video pages', ['node', S('qa_video.js'), f'{b}/video/index.html'], must=False)
    ok &= run('test: hub and sheets render', ['node', S('qa_page.js'), f'{b}/hub/index.html', f'{b}/shots'], must=False)
    print(f"""
== {'all checks passed' if ok else 'SOME CHECKS FAILED: see above'}
Create or update these artifacts (publish every file in each folder; keep build/ out of git):
  build/study   practice tests + flashcards   capabilities: {{"tts": {{}}}} (declare after the first publish)   → links.study
  build/video   topic videos                  capabilities: {{"tts": {{}}}} · files: build/video_work/publish_files.json → links.video
  build/sheets  topic infographics            —                                                               → links.sheets
  build/hub     study hub (the front door)    capabilities: {{"downloads": {{}}, "assets": {{}}}}             → links.hub
Then put the URLs in course.json "links", run build again (cached voices make it quick) and update each artifact.""")

if __name__ == '__main__':
    main()
