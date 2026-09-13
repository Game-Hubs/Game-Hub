window.GameHub_wordle = (() => {
    let canvas, ctx, onScore;
    let answer, guesses, evaluations, current, status, message, messageTimer;
    const WORD_LENGTH = 5;
    const MAX_GUESSES = 6;

    const WORDS = [
        'about','above','abuse','actor','acute','admit','adopt','adult','after','again',
        'agent','agree','ahead','alarm','album','alert','alike','alive','allow','alone',
        'along','alter','among','anger','angle','angry','apart','apple','apply','arena',
        'argue','arise','armor','aroma','array','arrow','aside','asset','audio','audit',
        'avoid','awake','award','aware','badly','baker','basic','basis','beach','began',
        'begin','begun','being','below','bench','birth','black','blade','blame','blank',
        'blast','blend','blind','block','blood','board','boost','booth','bound','brain',
        'brand','brave','bread','break','breed','brick','brief','bring','broad','broke',
        'brown','build','built','bunch','burst','cabin','cable','candy','carry','catch',
        'cause','chain','chair','chalk','champ','chaos','charm','chart','chase','cheap',
        'check','cheer','chess','chest','chief','child','chill','choir','choke','chose',
        'civil','claim','class','clean','clear','clerk','click','cliff','climb','clock',
        'close','cloth','cloud','clown','coach','coast','count','court','cover','craft',
        'crane','crash','crawl','crazy','cream','creek','crime','crisp','cross','crowd',
        'crown','crude','cruel','crush','curve','cycle','daily','dance','death','delay',
        'depth','diary','dirty','doubt','dozen','draft','drain','drama','drank','drawn',
        'dream','dress','dried','drift','drink','drive','drove','eager','eagle','early',
        'earth','elect','elite','empty','enemy','enjoy','enter','entry','equal','error',
        'essay','event','every','exact','exist','extra','faith','false','fault','favor',
        'feast','fence','fever','fiber','field','fifth','fifty','fight','final','first',
        'fixed','flame','flash','fleet','flesh','float','flock','flood','floor','flour',
        'fluid','focus','force','forge','forth','forty','forum','found','frame','fraud',
        'fresh','front','frost','fruit','fully','funny','gauge','ghost','giant','given',
        'glass','gleam','globe','glory','glove','grace','grade','grain','grand','grant',
        'grape','graph','grasp','grass','grave','great','greed','green','greet','grief',
        'grill','grind','groan','groom','gross','group','grown','guard','guess','guest',
        'guide','habit','happy','harsh','heart','heavy','hedge','hello','hence','hobby',
        'honor','horse','hotel','house','human','humor','hurry','ideal','image','imply',
        'index','inner','input','irony','issue','ivory','joint','judge','juice','knife',
        'knock','known','label','labor','large','laser','later','laugh','layer','learn',
        'lease','least','leave','legal','lemon','level','light','limit','local','lodge',
        'logic','loose','lover','lower','loyal','lucky','lunch','magic','major','maker',
        'march','match','maybe','mayor','meant','medal','media','merit','metal','meter',
        'midst','might','minor','minus','mixed','model','moist','money','month','moral',
        'motor','mount','mouse','mouth','moved','movie','music','naked','nasty','nerve',
        'never','newly','night','noble','noise','north','novel','nurse','occur','ocean',
        'offer','often','olive','onion','opera','orbit','order','organ','other','ought',
        'outer','owner','paint','panel','panic','paper','party','pasta','patch','pause',
        'peace','pearl','phase','phone','photo','piano','piece','pilot','pitch','pizza',
        'place','plain','plane','plant','plate','plaza','point','pound','power','press',
        'price','pride','prime','print','prior','prize','proof','proud','prove','pulse',
        'punch','pupil','puppy','query','quick','quiet','quite','quote','radar','radio',
        'raise','rally','ranch','range','rapid','ratio','reach','react','ready','realm',
        'rebel','refer','reign','relax','reply','right','rigid','risky','rival','river',
        'roast','robot','rocky','rough','round','route','royal','rural','sadly','salad',
        'sauce','scale','scare','scene','scent','scope','score','scout','screw','sense',
        'serve','seven','shade','shake','shall','shame','shape','share','shark','sharp',
        'shave','shelf','shell','shift','shine','shiny','shirt','shock','shoot','shore',
        'short','shout','shown','sight','silly','since','sixth','skill','skull','sleep',
        'slice','slide','slope','small','smart','smell','smile','smoke','snack','solar',
        'solid','solve','sorry','sound','south','space','spare','spark','speak','speed',
        'spell','spend','spent','spice','spine','spite','split','spoke','sport','spray',
        'squad','stack','staff','stage','stair','stake','stand','stark','start','state',
        'steak','steal','steam','steel','steep','stern','stick','stiff','still','sting',
        'stock','stone','stood','stool','store','storm','story','stove','strap','straw',
        'strip','study','stuff','style','sugar','suite','sunny','super','sweet','swift',
        'swing','sword','table','taken','taste','teach','teeth','theft','theme','there',
        'thick','thief','thing','think','third','those','three','threw','throw','thumb',
        'tiger','tight','timer','tired','title','today','token','topic','torch','total',
        'touch','tough','tower','toxic','trace','track','trade','trail','train','trait',
        'trash','treat','trend','trial','tribe','trick','trust','truth','twist','ultra',
        'uncle','under','union','unite','unity','until','upper','upset','urban','usage',
        'usual','valid','value','valve','vapor','vault','vivid','vocal','voice','waste',
        'watch','water','weigh','weird','whale','wheat','wheel','where','which','while',
        'white','whole','whose','woman','women','world','worry','worse','worst','worth',
        'would','wound','woven','wreck','wrist','write','wrong','yield','young','youth',
    ];

    const KEYBOARD_ROWS = [
        ['Q','W','E','R','T','Y','U','I','O','P'],
        ['A','S','D','F','G','H','J','K','L'],
        ['ENTER','Z','X','C','V','B','N','M','BACK'],
    ];

    const COLORS = {
        correct: '#27ae60',
        present: '#e1b12c',
        absent: '#4a4a55',
        empty: '#1c1c26',
        emptyBorder: 'rgba(255,255,255,0.15)',
        key: 'rgba(255,255,255,0.08)',
    };

    let keyRects = [];

    function init(c, cx, cb) {
        canvas = c; ctx = cx; onScore = cb;
    }

    function start() {
        answer = WORDS[Math.floor(Math.random() * WORDS.length)];
        guesses = [];
        evaluations = [];
        current = '';
        status = 'playing';
        message = '';
        canvas.addEventListener('mousedown', handleClick);
        document.addEventListener('keydown', handleKey);
        draw();
    }

    function stop() {
        clearTimeout(messageTimer);
        canvas.removeEventListener('mousedown', handleClick);
        document.removeEventListener('keydown', handleKey);
    }

    function flash(msg) {
        message = msg;
        clearTimeout(messageTimer);
        messageTimer = setTimeout(() => { message = ''; draw(); }, 1200);
        draw();
    }

    function evaluateGuess(guess) {
        const result = new Array(WORD_LENGTH).fill('absent');
        const answerLetters = answer.split('');
        const used = new Array(WORD_LENGTH).fill(false);
        for (let i = 0; i < WORD_LENGTH; i++) {
            if (guess[i] === answerLetters[i]) { result[i] = 'correct'; used[i] = true; }
        }
        for (let i = 0; i < WORD_LENGTH; i++) {
            if (result[i] === 'correct') continue;
            const idx = answerLetters.findIndex((l, j) => l === guess[i] && !used[j]);
            if (idx !== -1) { result[i] = 'present'; used[idx] = true; }
        }
        return result;
    }

    function submitGuess() {
        if (status !== 'playing') return;
        if (current.length !== WORD_LENGTH) { flash('Not enough letters'); return; }
        if (current !== answer && !WORDS.includes(current)) { flash('Not in word list'); return; }

        const evalRow = evaluateGuess(current);
        guesses.push(current);
        evaluations.push(evalRow);
        const won = current === answer;
        current = '';

        if (won) {
            status = 'won';
            onScore((MAX_GUESSES - guesses.length + 1) * 20);
        } else if (guesses.length >= MAX_GUESSES) {
            status = 'lost';
            onScore(0);
        }
        draw();
    }

    function pressKey(key) {
        if (status !== 'playing') return;
        if (key === 'ENTER') { submitGuess(); return; }
        if (key === 'BACK') { current = current.slice(0, -1); draw(); return; }
        if (/^[A-Z]$/.test(key) && current.length < WORD_LENGTH) {
            current += key.toLowerCase();
            draw();
        }
    }

    function handleKey(e) {
        const k = e.key.toUpperCase();
        if (k === 'ENTER') pressKey('ENTER');
        else if (k === 'BACKSPACE') pressKey('BACK');
        else if (/^[A-Z]$/.test(k)) pressKey(k);
    }

    function handleClick(e) {
        const rect = canvas.getBoundingClientRect();
        const scaleX = canvas.width / rect.width;
        const scaleY = canvas.height / rect.height;
        const mx = (e.clientX - rect.left) * scaleX;
        const my = (e.clientY - rect.top) * scaleY;

        if (status !== 'playing') {
            const r = restartRect();
            if (mx >= r.x && mx <= r.x + r.w && my >= r.y && my <= r.y + r.h) {
                start();
            }
            return;
        }

        for (const k of keyRects) {
            if (mx >= k.x && mx <= k.x + k.w && my >= k.y && my <= k.y + k.h) {
                pressKey(k.key);
                return;
            }
        }
    }

    function keyStatuses() {
        const map = {};
        evaluations.forEach((row, i) => {
            const guess = guesses[i];
            row.forEach((s, j) => {
                const letter = guess[j].toUpperCase();
                const priority = ['correct', 'present', 'absent'];
                if (!map[letter] || priority.indexOf(s) < priority.indexOf(map[letter])) map[letter] = s;
            });
        });
        return map;
    }

    function restartRect() {
        return { x: canvas.width / 2 - 70, y: 430, w: 140, h: 40 };
    }

    function draw() {
        ctx.fillStyle = '#0a0a14';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        const TILE = 44, GAP = 8;
        const gridW = WORD_LENGTH * TILE + (WORD_LENGTH - 1) * GAP;
        const startX = (canvas.width - gridW) / 2;
        const startY = 16;

        for (let row = 0; row < MAX_GUESSES; row++) {
            const guess = guesses[row];
            const evalRow = evaluations[row];
            const isCurrentRow = row === guesses.length && status === 'playing';
            for (let col = 0; col < WORD_LENGTH; col++) {
                const x = startX + col * (TILE + GAP);
                const y = startY + row * (TILE + GAP);
                let letter = '', fill = COLORS.empty, border = COLORS.emptyBorder;

                if (guess) {
                    letter = guess[col].toUpperCase();
                    fill = COLORS[evalRow[col]];
                    border = fill;
                } else if (isCurrentRow && current[col]) {
                    letter = current[col].toUpperCase();
                    border = 'rgba(255,255,255,0.4)';
                }

                ctx.fillStyle = fill;
                ctx.fillRect(x, y, TILE, TILE);
                ctx.strokeStyle = border;
                ctx.lineWidth = 2;
                ctx.strokeRect(x, y, TILE, TILE);

                if (letter) {
                    ctx.fillStyle = '#fff';
                    ctx.font = "bold 22px 'Inter', sans-serif";
                    ctx.textAlign = 'center';
                    ctx.textBaseline = 'middle';
                    ctx.fillText(letter, x + TILE / 2, y + TILE / 2 + 1);
                }
            }
        }
        ctx.textAlign = 'left';
        ctx.textBaseline = 'alphabetic';

        // Message
        if (message) {
            ctx.fillStyle = '#fff';
            ctx.font = "bold 13px 'Inter', sans-serif";
            ctx.textAlign = 'center';
            ctx.fillText(message, canvas.width / 2, 16 + MAX_GUESSES * (TILE + GAP) + 14);
            ctx.textAlign = 'left';
        }

        // Keyboard
        keyRects = [];
        const statuses = keyStatuses();
        const keyboardTop = startY + MAX_GUESSES * (TILE + GAP) + 26;
        const KEY_H = 36, KEY_GAP = 5;
        KEYBOARD_ROWS.forEach((row, i) => {
            const widths = row.map(k => (k === 'ENTER' || k === 'BACK') ? 56 : 34);
            const rowW = widths.reduce((a, b) => a + b, 0) + KEY_GAP * (row.length - 1);
            let x = (canvas.width - rowW) / 2;
            const y = keyboardTop + i * (KEY_H + KEY_GAP);
            row.forEach((key, j) => {
                const w = widths[j];
                const st = statuses[key];
                ctx.fillStyle = st ? COLORS[st] : COLORS.key;
                ctx.fillRect(x, y, w, KEY_H);
                ctx.fillStyle = '#fff';
                ctx.font = "bold 12px 'Inter', sans-serif";
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillText(key === 'BACK' ? '⌫' : key, x + w / 2, y + KEY_H / 2 + 1);
                keyRects.push({ x, y, w, h: KEY_H, key });
                x += w + KEY_GAP;
            });
        });
        ctx.textAlign = 'left';
        ctx.textBaseline = 'alphabetic';

        if (status !== 'playing') {
            ctx.fillStyle = 'rgba(0,0,0,0.6)';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            ctx.fillStyle = '#fff';
            ctx.textAlign = 'center';
            ctx.font = "bold 24px 'Orbitron', sans-serif";
            ctx.fillText(status === 'won' ? 'YOU GOT IT!' : 'OUT OF GUESSES', canvas.width / 2, canvas.height / 2 - 60);
            ctx.font = "16px 'Inter', sans-serif";
            ctx.fillText('The word was: ' + answer.toUpperCase(), canvas.width / 2, canvas.height / 2 - 25);

            const r = restartRect();
            ctx.fillStyle = '#6c5ce7';
            ctx.fillRect(r.x, r.y, r.w, r.h);
            ctx.fillStyle = '#fff';
            ctx.font = "bold 14px 'Inter', sans-serif";
            ctx.textBaseline = 'middle';
            ctx.fillText('Play Again', r.x + r.w / 2, r.y + r.h / 2 + 1);
            ctx.textAlign = 'left';
            ctx.textBaseline = 'alphabetic';
        }
    }

    function getControls() { return 'Type letters, Enter to submit, Backspace to delete'; }

    return { init, start, stop, getControls };
})();
