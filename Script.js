(function(){
        // ---------- CANVAS ----------
        const canvas = document.getElementById('gameCanvas');
        const ctx = canvas.getContext('2d');
        
        // O'lchamlar (statsion 800x600 ammo moslashuvchan)
        let cw = 800;
        let ch = 600;
        canvas.width = cw;
        canvas.height = ch;
        
        // ---------- O'YIN HOLATI ----------
        let gameRunning = false;
        let animationId = null;
        
        // Ball & hayot
        let score = 0;
        let lives = 3;
        let highScore = 0;
        
        // Yuqori ballni localStorage'dan o'qish
        function loadHighScore() {
            const saved = localStorage.getItem('appleCatcherHighScore');
            if(saved !== null && !isNaN(parseInt(saved))) {
                highScore = parseInt(saved);
                document.getElementById('highScoreValue').innerText = highScore;
            } else {
                highScore = 0;
                document.getElementById('highScoreValue').innerText = "0";
            }
        }
        
        function updateHighScoreUI() {
            document.getElementById('highScoreValue').innerText = highScore;
            if(score > highScore) {
                highScore = score;
                localStorage.setItem('appleCatcherHighScore', highScore);
                document.getElementById('highScoreValue').innerText = highScore;
            }
        }
        
        // UI elementlarni yangilash
        function updateUI() {
            document.getElementById('scoreValue').innerText = score;
            document.getElementById('livesValue').innerText = lives;
            updateHighScoreUI();
        }
        
        // ---------- SAVAT ----------
        const basket = {
            width: 100,
            height: 50,
            x: cw/2 - 50,
            y: ch - 70,
            color: '#CD7F32', // bronza
            speed: 7
        };
        
        // Sichqoncha / sensor harakati uchun
        let mouseX = basket.x + basket.width/2;
        
        // ---------- OLMA TURLARI ----------
        const APPLE_TYPES = {
            NORMAL: { name: 'normal', color: '#E34234', points: 1, emoji: '🍎', radius: 14 },
            GOLDEN: { name: 'golden', color: '#FFD700', points: 3, emoji: '⭐', radius: 14, shadow: 'gold' },
            ROTTEN: { name: 'rotten', color: '#5E3A2F', points: -1, emoji: '💀', radius: 14 }
        };
        
        class FallingItem {
            constructor(x, typeKey) {
                this.x = x;
                this.y = -20;
                this.type = typeKey; // 'NORMAL', 'GOLDEN', 'ROTTEN'
                this.radius = APPLE_TYPES[typeKey].radius;
                this.speedY = 2.5; // boshlang'ich tezlik, vaqt o'tishi bilan global multiplier
            }
            
            draw(ctx) {
                const t = APPLE_TYPES[this.type];
                ctx.save();
                ctx.shadowBlur = 8;
                ctx.shadowColor = this.type === 'GOLDEN' ? 'rgba(255,215,0,0.7)' : 'rgba(0,0,0,0.3)';
                // Tanasi
                ctx.beginPath();
                ctx.arc(this.x, this.y, this.radius, 0, Math.PI*2);
                ctx.fillStyle = t.color;
                ctx.fill();
                ctx.strokeStyle = '#4a2a1a';
                ctx.lineWidth = 1.5;
                ctx.stroke();
                // barg
                ctx.beginPath();
                ctx.moveTo(this.x+5, this.y-12);
                ctx.quadraticCurveTo(this.x+12, this.y-18, this.x+8, this.y-8);
                ctx.fillStyle = '#6B8E23';
                ctx.fill();
                // emoji yozuv yoki ichki nuqta
                ctx.font = `${this.radius+4}px "Segoe UI Emoji"`;
                ctx.fillStyle = 'white';
                ctx.shadowBlur = 2;
                ctx.fillText(t.emoji, this.x-11, this.y+7);
                ctx.restore();
            }
            
            update(globalSpeedMultiplier) {
                this.y += this.speedY * globalSpeedMultiplier;
            }
        }
        
        // Barcha tushayotgan narsalar
        let items = [];
        
        // Tezlik multiplikatori (vaqt o'tishi bilan ortadi)
        let currentSpeedMultiplier = 1.0;
        let speedIncreaseInterval = null;
        
        // Olma hosil qilish intervalid
        let spawnInterval = null;
        
        // ---------- TO'QNASHUV ----------
        function checkCollisions() {
            for(let i=0; i<items.length; i++) {
                const item = items[i];
                // Savat bilan to'qnashuv? (to'rtburchak & aylana)
                const basketLeft = basket.x;
                const basketRight = basket.x + basket.width;
                const basketTop = basket.y;
                const basketBottom = basket.y + basket.height;
                
                const closestX = Math.max(basketLeft, Math.min(item.x, basketRight));
                const closestY = Math.max(basketTop, Math.min(item.y, basketBottom));
                const dx = closestX - item.x;
                const dy = closestY - item.y;
                const dist = Math.sqrt(dx*dx + dy*dy);
                
                if(dist < item.radius) {
                    // TO'QNASHUV!
                    const typeData = APPLE_TYPES[item.type];
                    if(typeData.points > 0) {
                        // oddiy yoki oltin
                        score += typeData.points;
                        playSound(typeData.points === 3 ? 'gold' : 'catch');
                    } else if(typeData.points < 0) {
                        // chirigan olma
                        lives -= 1;
                        playSound('rotten');
                        if(lives <= 0) {
                            lives = 0;
                            gameOver();
                        }
                    }
                    updateUI();
                    // olmani o'chirish
                    items.splice(i,1);
                    i--;
                    continue;
                }
                
                // Agar polga tushib ketsa (hayot yo'qotish)
                if(item.y + item.radius >= ch) {
                    if(item.type !== 'ROTTEN') { 
                        // chirigan olma tushganda qo'shimcha jazo bermaymiz, faqat ushlansa jazo
                        // lekin oddiy/oltin tushib ketsa hayot ketadi
                        lives -= 1;
                        playSound('miss');
                        updateUI();
                        if(lives <= 0) {
                            gameOver();
                        }
                    } else {
                        // chirigan polga tushsa hech qanday ta'sir yo'q, shunchaki yo'qoladi
                        // (salbiy effekt faqat tutganda)
                    }
                    items.splice(i,1);
                    i--;
                }
            }
        }
        
        // ---------- O'YINNI TUGATISH ----------
        function gameOver() {
            if(!gameRunning) return;
            gameRunning = false;
            if(spawnInterval) clearInterval(spawnInterval);
            if(speedIncreaseInterval) clearInterval(speedIncreaseInterval);
            if(animationId) cancelAnimationFrame(animationId);
            
            document.getElementById('finalScore').innerText = score;
            document.getElementById('gameOverScreen').style.display = 'flex';
            // Yangi rekordni tekshirish
            updateHighScoreUI();
        }
        
        // ---------- SPAWNER (Tasodifiy, vaqt o'tishi bilan tezlik va oraliq qisqarishi) ----------
        let baseSpawnDelay = 900; // ms
        
        function startSpawning() {
            if(spawnInterval) clearInterval(spawnInterval);
            // spawn tezligi o'yin davomida biroz tezlashadi (lekin o'zgarmasligi mumkin, bemalol)
            // Asosiy qiyinchilik tezlik multiplikatorida
            spawnInterval = setInterval(() => {
                if(!gameRunning) return;
                spawnRandomItem();
            }, baseSpawnDelay);
        }
        
        function spawnRandomItem() {
            if(!gameRunning) return;
            const randX = 20 + Math.random() * (cw - 100);
            // ehtimollik: 70% normal, 15% oltin, 15% chirigan
            const rand = Math.random();
            let typeKey = 'NORMAL';
            if(rand < 0.15) typeKey = 'GOLDEN';
            else if(rand < 0.3) typeKey = 'ROTTEN';
            else typeKey = 'NORMAL';
            
            const newItem = new FallingItem(randX, typeKey);
            items.push(newItem);
        }
        
        // Tezlikni oshirish (vaqt o'tishi bilan)
        function startSpeedIncreaser() {
            if(speedIncreaseInterval) clearInterval(speedIncreaseInterval);
            speedIncreaseInterval = setInterval(() => {
                if(gameRunning && currentSpeedMultiplier < 3.2) {
                    currentSpeedMultiplier += 0.07;
                    if(currentSpeedMultiplier > 3.2) currentSpeedMultiplier = 3.2;
                }
            }, 5000); // har 5 sekundda tezlik oshadi 
        }
        
        // ---------- OVQZ EFFEKTLARI (Web Audio API | oddiy beep o'rniga real audio) ----------
        // Oddiy sintetik tovushlar
        let audioCtx = null;
        function initAudio() {
            if(!audioCtx && window.AudioContext) {
                audioCtx = new (window.AudioContext || window.webkitAudioContext)();
            }
        }
        
        function playSound(type) {
            if(!audioCtx) initAudio();
            if(!audioCtx) return;
            // foydalanuvchi interfeysidan keyin boshlash
            if(audioCtx.state === 'suspended') {
                audioCtx.resume();
            }
            const osc = audioCtx.createOscillator();
            const gain = audioCtx.createGain();
            osc.connect(gain);
            gain.connect(audioCtx.destination);
            gain.gain.value = 0.2;
            let freq = 800;
            let duration = 0.2;
            switch(type) {
                case 'catch': freq = 660; duration = 0.12; break;
                case 'gold': freq = 1318.52; duration = 0.25; break;
                case 'rotten': freq = 220; duration = 0.4; gain.gain.value = 0.15; break;
                case 'miss': freq = 150; duration = 0.35; gain.gain.value = 0.12; break;
                default: freq = 500;
            }
            osc.frequency.value = freq;
            osc.type = 'sine';
            osc.start();
            gain.gain.exponentialRampToValueAtTime(0.00001, audioCtx.currentTime + duration);
            osc.stop(audioCtx.currentTime + duration);
        }
        
        // ---------- CHIZISH / RENDER ----------
        function drawBackground() {
            // Osmon va daraxt
            ctx.fillStyle = '#87CEEB';
            ctx.fillRect(0,0,cw,ch);
            // daraxt tanasi
            ctx.fillStyle = '#8B5A2B';
            ctx.fillRect(40, ch-180, 45, 150);
            ctx.fillStyle = '#3c9e3c';
            ctx.beginPath();
            ctx.ellipse(62, ch-200, 55, 70, 0, 0, Math.PI*2);
            ctx.fill();
            ctx.fillStyle = '#2c6e2c';
            ctx.beginPath();
            ctx.ellipse(28, ch-215, 40, 50, -0.3, 0, Math.PI*2);
            ctx.fill();
            ctx.beginPath();
            ctx.ellipse(96, ch-210, 38, 48, 0.2, 0, Math.PI*2);
            ctx.fill();
        }
        
        function drawBasket() {
            ctx.save();
            ctx.shadowBlur = 12;
            ctx.shadowColor = 'rgba(0,0,0,0.5)';
            // savat tanasi (yumaloq savat)
            ctx.fillStyle = '#D2B48C';
            ctx.beginPath();
            ctx.roundRect(basket.x, basket.y, basket.width, basket.height, 25);
            ctx.fill();
            ctx.fillStyle = '#A0522D';
            ctx.beginPath();
            ctx.roundRect(basket.x+6, basket.y-8, basket.width-12, 14, 7);
            ctx.fill();
            // tutqich
            ctx.strokeStyle = '#8B4513';
            ctx.lineWidth = 6;
            ctx.beginPath();
            ctx.moveTo(basket.x+15, basket.y-2);
            ctx.quadraticCurveTo(basket.x+basket.width/2, basket.y-18, basket.x+basket.width-15, basket.y-2);
            ctx.stroke();
            // to'qilgan chiziqlar
            for(let i=0; i<4; i++) {
                ctx.beginPath();
                ctx.moveTo(basket.x+10+i*22, basket.y+5);
                ctx.lineTo(basket.x+18+i*22, basket.y+basket.height-8);
                ctx.lineWidth = 2;
                ctx.strokeStyle = '#8B5A2B';
                ctx.stroke();
            }
            ctx.restore();
        }
        
        // roundRect yordamchi
        if(!CanvasRenderingContext2D.prototype.roundRect) {
            CanvasRenderingContext2D.prototype.roundRect = function(x, y, w, h, r) {
                if (w < 2 * r) r = w / 2;
                if (h < 2 * r) r = h / 2;
                this.moveTo(x+r, y);
                this.lineTo(x+w-r, y);
                this.quadraticCurveTo(x+w, y, x+w, y+r);
                this.lineTo(x+w, y+h-r);
                this.quadraticCurveTo(x+w, y+h, x+w-r, y+h);
                this.lineTo(x+r, y+h);
                this.quadraticCurveTo(x, y+h, x, y+h-r);
                this.lineTo(x, y+r);
                this.quadraticCurveTo(x, y, x+r, y);
                return this;
            };
        }
        
        function drawItems() {
            for(let item of items) {
                item.draw(ctx);
            }
        }
        
        function drawSpeedMeter() {
            ctx.font = "bold 14px monospace";
            ctx.fillStyle = "#fff7dd";
            ctx.shadowBlur = 0;
            ctx.fillText(`⚡ Tezlik: ${currentSpeedMultiplier.toFixed(1)}x`, cw-90, 40);
        }
        
        function render() {
            if(!gameRunning) return;
            drawBackground();
            drawItems();
            drawBasket();
            drawSpeedMeter();
        }
        
        // ---------- O'YIN YANGILASH (ANIMATION LOOP) ----------
        function updateGame() {
            if(!gameRunning) return;
            // har bir elementni yangilash
            for(let item of items) {
                item.update(currentSpeedMultiplier);
            }
            checkCollisions();
            render();
        }
        
        function gameLoop() {
            if(!gameRunning) return;
            updateGame();
            animationId = requestAnimationFrame(gameLoop);
        }
        
        // ---------- BOSHQARUV (Klaviatura + Sichqoncha + Sensor) ----------
        function handleKeyboard(e) {
            if(!gameRunning) return;
            const key = e.key;
            if(key === 'ArrowLeft') {
                basket.x = Math.max(0, basket.x - basket.speed);
                mouseX = basket.x + basket.width/2;
                e.preventDefault();
            } else if(key === 'ArrowRight') {
                basket.x = Math.min(cw - basket.width, basket.x + basket.speed);
                mouseX = basket.x + basket.width/2;
                e.preventDefault();
            }
        }
        
        function handleMouseMove(e) {
            if(!gameRunning) return;
            const rect = canvas.getBoundingClientRect();
            const scaleX = canvas.width / rect.width;
            let canvasX = (e.clientX - rect.left) * scaleX;
            canvasX = Math.min(cw - basket.width/2, Math.max(basket.width/2, canvasX));
            basket.x = Math.min(cw - basket.width, Math.max(0, canvasX - basket.width/2));
            mouseX = basket.x + basket.width/2;
        }
        
        function handleTouchMove(e) {
            if(!gameRunning) return;
            e.preventDefault();
            const rect = canvas.getBoundingClientRect();
            const touch = e.touches[0];
            const scaleX = canvas.width / rect.width;
            let canvasX = (touch.clientX - rect.left) * scaleX;
            canvasX = Math.min(cw - basket.width/2, Math.max(basket.width/2, canvasX));
            basket.x = Math.min(cw - basket.width, Math.max(0, canvasX - basket.width/2));
        }
        
        // ---------- O'YINNI QAYTA ISHGA TUSHURISH ----------
        function resetAndStart() {
            // tozalash
            if(spawnInterval) clearInterval(spawnInterval);
            if(speedIncreaseInterval) clearInterval(speedIncreaseInterval);
            if(animationId) cancelAnimationFrame(animationId);
            
            items = [];
            score = 0;
            lives = 3;
            currentSpeedMultiplier = 1.0;
            basket.x = cw/2 - basket.width/2;
            mouseX = basket.x + basket.width/2;
            
            updateUI();
            gameRunning = true;
            
            // ekranlarni yashirish
            document.getElementById('startScreen').style.display = 'none';
            document.getElementById('gameOverScreen').style.display = 'none';
            
            startSpawning();
            startSpeedIncreaser();
            
            // Audio kontekstni resume qilish
            if(audioCtx && audioCtx.state === 'suspended') {
                audioCtx.resume();
            }
            
            animationId = requestAnimationFrame(gameLoop);
        }
        
        // ---------- BOSHLANG'ICH EKRAN ----------
        function initGame() {
            loadHighScore();
            updateUI();
            document.getElementById('startBtn').addEventListener('click', () => {
                if(audioCtx && audioCtx.state === 'suspended') audioCtx.resume();
                resetAndStart();
            });
            document.getElementById('restartBtn').addEventListener('click', () => {
                resetAndStart();
            });
            // Klaviatura
            window.addEventListener('keydown', handleKeyboard);
            canvas.addEventListener('mousemove', handleMouseMove);
            canvas.addEventListener('touchmove', handleTouchMove, { passive: false });
            canvas.addEventListener('touchstart', (e) => e.preventDefault());
            // sichqonchani canvasdan tashqari ham kuzatish?
            document.body.style.touchAction = 'none';
        }
        
        // dastlabki holat start ekrani
        gameRunning = false;
        initGame();
    })();