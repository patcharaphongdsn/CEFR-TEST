# DSN English Placement Lab — V2 Neural Listening

เว็บฝึกประเมินภาษาอังกฤษ A1–C2 พร้อม PP Buddy (ไฟล์ภาพของครูพีพี)
180 ข้อปรนัยและ 18 งานเขียน · โหมด Quick / Standard / Intensive

## วิธีติดตั้ง GitHub Pages (แนะนำ)

1. แตก ZIP ทั้งหมด **ห้ามอัปโหลดไฟล์ ZIP โดยตรง** สร้าง Repository ใหม่บน GitHub
   ใช้ชื่อเช่น `dsn-english-placement` และเลือก Public ถ้าต้องการ GitHub Pages ฟรี
   และพร้อมให้ผู้ที่มีลิงก์เข้าถึงเว็บกับซอร์สโค้ด
2. นำไฟล์และโฟลเดอร์ทั้งหมดในแพ็กเกจขึ้น branch `main` ที่ระดับรากของ repository
   โดยใช้ GitHub Desktop หรือ GitHub Web UI (วิธี Web ให้ตรวจสอบว่าไฟล์
   `.github/workflows/deploy.yml` ถูกอัปโหลดด้วย เพราะชื่อโฟลเดอร์เริ่มด้วยจุด)
   หากโฟลเดอร์ดังกล่าวไม่ถูกอัปโหลด ให้กด Add file → Create new file
   ตั้งชื่อ `.github/workflows/deploy.yml` และคัดลอกข้อความทั้งหมดจาก
   `deploy-workflow.yml.txt` แล้ว Commit
3. ไปที่ **Settings → Pages → Build and deployment → Source → GitHub Actions**.
4. ไปที่ **Actions → Build and publish English Placement Lab → Run workflow** (branch main).
   รอจน Build และ Deploy ขึ้นสีเขียวทั้งคู่; ครั้งแรกต้องดาวน์โหลดโมเดลเสียงและสร้าง MP3
   อาจใช้เวลาหลายนาทีถึงหลักสิบนาที (ขึ้นกับเครื่องและการดาวน์โหลด)
5. ไปที่ Settings → Pages เพื่อตรวจ URL และทดสอบ เสียงทดสอบภาษาอังกฤษ บนหน้าแรก
   เมื่อ Action สำเร็จครบทั้ง Build และ Deploy แล้ว

**อย่าเลือก Deploy from a branch** หากยังไม่ได้สร้างเสียงเอง เพราะแพ็กเกจนี้จงใจไม่รวมเสียงหุ่นยนต์จาก V1
และไฟล์ MP3 ใหม่จะสร้างขึ้นระหว่าง GitHub Actions โดยอัตโนมัติ
ทุกครั้งที่แก้ bank.js หรือสคริปต์สร้างเสียงแล้ว push จะสร้างชุดเสียงตามข้อความใหม่
Cache จะใช้ไฟล์ที่ผ่านการตรวจแล้วเมื่อเนื้อหาเดิมไม่เปลี่ยน

## ทางเลือก: สร้างเสียงบนคอมพิวเตอร์เอง

สำหรับ Linux ที่มี Python 3.11/3.12, Node.js และสิทธิ์ติดตั้งแพ็กเกจระบบ:
```bash
sudo apt-get install -y espeak-ng ffmpeg libsndfile1
python3 -m venv .venv
source .venv/bin/activate
pip install torch --index-url https://download.pytorch.org/whl/cpu
pip install -r requirements-audio.txt
python scripts/generate_audio.py
python scripts/generate_audio.py --check-only
node scripts/validate.cjs
python -m http.server 8000
```
เปิด http://localhost:8000; ไม่ต้องใช้ API key. เครือข่ายต้องเข้าถึง Hugging Face/PyPI สำหรับดาวน์โหลดโมเดลและไลบรารีในครั้งแรก
สำหรับ Windows ใช้ WSL/Ubuntu เพื่อทำตามชุดคำสั่งเดียวกันได้ หรือใช้ GitHub Actions โดยไม่ติดตั้งโมเดลในเครื่อง

ถ้าจะ Deploy from a branch เอง ให้เปลี่ยน .gitignore โดยลบสองบรรทัดที่กันไฟล์ audio/*.mp3 และ audio/manifest.json
แล้ว commit ไฟล์ MP3 ที่ผ่านการตรวจครบ 31 ไฟล์ก่อนใช้งาน (ไฟล์ทดสอบ 1 + บทฟัง 30)

## สิ่งที่เปลี่ยนจาก V1
- เสียง Kokoro-82M Neural TTS (ใช้โมเดล Apache 2.0) แทน Flite; 30 บทฟัง + 1 เสียงทดสอบ
- บทสนทนาโต้ตอบ 12 บท มีเสียงผู้พูดสองคน สลับเสียงหญิง/ชายและสำเนียง US/UK (รวมบททดสอบเป็น 13 คลิปสองเสียง)
- ความเร็วต่างกันตามระดับ CEFR, เว้นช่วงตามธรรมชาติระหว่างคนพูด ปรับความดังใกล้เคียงกัน
- ฟังได้ไม่เกินสองครั้งต่อบท ไม่มี API key ใน frontend ไม่มีค่า API ต่อผู้สอบ
- เก็บโจทย์เฉลยและ transcript สำหรับการทบทวนหลังสอบ; ยังคงสามโหมด ระบบ PP Buddy และประวัติผลในเบราว์เซอร์

## โครงสร้างไฟล์
- index.html — หน้าเว็บไซต์
- style.css — หน้าตาเว็บ
- bank.js — คลังข้อสอบทั้งหมด รวมข้อความสำหรับบทฟัง
- app.js — ระบบสุ่มข้อสอบ จับเวลา ตรวจผล รายงานผล PP Buddy
- pp-buddy.webp — รูปตัวละคร
- audio/ — ไฟล์เสียง MP3 ที่สร้างจาก bank.js
- scripts/export-listening.cjs — ดึงบทฟังและบทสนทนาจาก bank.js ไปสร้างเสียง
- scripts/generate_audio.py — สังเคราะห์เสียง ตรวจ MP3 และบันทึก checksum
- scripts/validate.cjs — ทดสอบจำนวนข้อ คะแนนและการสุ่ม
- .github/workflows/deploy.yml — ขั้นตอนสร้างเสียงและเผยแพร่เว็บ
- deploy-workflow.yml.txt — สำเนา workflow สำหรับคัดลอกเมื่อจำเป็น

## หมายเหตุสำคัญ
แพ็กเกจส่งมอบซอร์สโค้ดและ workflow เพื่อให้ไปติดตั้งเอง; ไม่ได้บรรจุไฟล์ MP3 คุณภาพ Neural ที่สร้างเสร็จล่วงหน้า
การรัน workflow จริงยังต้องทดสอบใน GitHub repository ของผู้ใช้ เมื่อสำเร็จจะมี 31 MP3 พร้อมใช้งาน
GitHub-hosted runner สำหรับ Public repository แบบมาตรฐานไม่มีค่าใช้บริการ Actions ตามเงื่อนไขของ GitHub;
บัญชี/โควตาและนโยบายการใช้บริการอาจมีข้อจำกัด

เว็บนี้เป็นแบบฝึกซ้อม ไม่ใช่ข้อสอบรับรอง CEFR ทางการ; เกณฑ์คะแนนยังไม่ได้สอบเทียบมาตรฐาน
Writing ต้องใช้ครูตรวจตาม rubric และ PP Buddy ไม่ใช่ AI สนทนาเต็มรูปแบบ
ประวัติการสอบเก็บใน browser localStorage ไม่ส่งให้ครูโดยอัตโนมัติ
ข้อสอบและเฉลยอยู่ใน JavaScript ฝั่งผู้ใช้ จึงดูได้จาก source; ไม่เหมาะใช้สำหรับสอบจริงที่ต้องป้องกันการทุจริตหรือจัดอันดับเดิมพันสูง

## Credits / Sources
- Original questions, scripts and educational UI created for DSN Special Program practice.
- CEFR descriptors: https://www.coe.int/en/web/common-european-framework-reference-languages/cefr-descriptors-search
- Cambridge task format: https://support.cambridgeenglish.org/hc/en-gb/articles/360000241043-Cambridge-English-Placement-Test-CEPT-Types-of-CEPT-Questions
- Kokoro model: https://huggingface.co/hexgrad/Kokoro-82M (Apache-2.0)
- Kokoro project: https://github.com/hexgrad/kokoro
- GitHub custom Pages workflow: https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages
