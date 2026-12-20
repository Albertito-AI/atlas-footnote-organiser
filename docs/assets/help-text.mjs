// The quick start follows the same source-entry and output labels as the interface.
import { languageNames } from './i18n.mjs';

export const helpText = Object.freeze({
  en: {
    heading: 'How to use',
    intro: 'Build a citation from the work in front of you, then place it where your reader can use it to find the passage.',
    stepTitles: ['Enter one source', 'Check the details against the publication', 'Choose the style and output', 'Copy the citation into your paper'],
    steps: [
      "Paste one complete reference in the box. Choose a style and output under Convert to, then select Convert now. More source tools includes manual entry and DOI lookup. You can also paste one BibTeX, RIS or CSL-JSON record.",
      'Check the spelling and order of names, the title and the year. Put the publication’s full page range in Source pages. In Pinpoint, enter the precise page, paragraph or section you cite.',
      'Choose the style required for your assignment. Use Full footnote for a first note, In-text citation for the body of the paper and Reference entry for the reference list. In a numbered style, set Number in your paper to the number assigned to this source.',
      'Select Copy citation. For a footnote, place the cursor after the relevant text in Word or Google Docs, insert a footnote and paste into it. Use ordinary paste to preserve italics. If the browser copied plain text, restore italics using the preview.',
    ],
    creator: 'Creator of Atlas Footnote Organiser',
    lawResearch: 'Research on ESG law in ASEAN',
    pageQuestion: 'Baron’s article spans pages 193–200. How would you cite page 194?',
    compareStyles: 'Compare three styles (English)',
    training: 'Citation workshops',
    reading: 'Guides and documentation',
    student: 'Student handbook (English)',
    whitepaper: 'White paper (English)',
    technical: 'Logic and function reference (English)',
    pdf: 'Download the white paper as a PDF',
    return: 'Open the formatter',
  },
  'zh-Hans': {
    heading: '使用说明',
    intro: '根据手边的原文编写引文，并将引文放到恰当位置，让读者能找到你引用的具体段落。',
    stepTitles: ['输入一条文献', '对照原文核对信息', '选择格式和输出形式', '将引文复制到论文中'],
    steps: [
      "粘贴一条完整引文，在“转换为”中选择引用格式和输出形式，然后点击“立即转换”。“更多文献工具”提供手动填写和 DOI 查找。也可以粘贴一条 BibTeX、RIS 或 CSL-JSON 记录。",
      '核对作者姓名、署名顺序、标题和年份。在“文献页码范围”填写文献发表时的全部起止页码。在“具体引注位置”填写实际引用的页码、段号或条文号。',
      '选择作业规定的引用格式。首次以脚注引用时选择“完整脚注”，正文中使用“正文引注”，文末参考文献表使用“参考文献条目”。如果格式采用编号，在“论文中的引文编号”填写分配给该文献的编号。',
      '选择“复制引文”。如需脚注，在 Word 或 Google 文档中将光标放在相关文字后，插入脚注，再将引文粘贴到脚注里。用常规粘贴保留斜体。若浏览器复制的是纯文本，请对照预览恢复斜体。',
    ],
    creator: 'Atlas Footnote Organiser 开发者',
    lawResearch: '东盟环境、社会与治理法律研究',
    pageQuestion: 'Baron 的文章刊于第 193 至 200 页。如何引用第 194 页的内容？',
    compareStyles: '比较三种引注格式（英文）',
    training: '引注工作坊',
    reading: '指南与文档',
    student: '学生手册（英文）',
    whitepaper: '白皮书（英文）',
    technical: '处理逻辑与函数参考（英文）',
    pdf: '下载 PDF 版白皮书',
    return: '打开引文格式转换工具',
  },
  'zh-Hant': {
    heading: '使用說明',
    intro: '根據手邊的原文撰寫引文，並將引文放在適當位置，讓讀者能找到你引用的段落。',
    stepTitles: ['輸入一筆文獻', '對照原文核對資料', '選擇格式和輸出形式', '將引文複製到論文中'],
    steps: [
      "貼上一筆完整引文，在「轉換為」中選擇引用格式和輸出形式，再點選「立即轉換」。「更多文獻工具」提供手動輸入及 DOI 查詢。也可以貼上一筆 BibTeX、RIS 或 CSL-JSON 紀錄。",
      '核對作者姓名、署名順序、標題和年份。在「文獻頁碼範圍」填寫文獻出版時的完整起訖頁碼。在「具體引註位置」填寫實際引用的頁碼、段號或條文號。',
      '選擇作業指定的引用格式。首次以註腳引用時選擇「完整註腳」，正文使用「文內引註」，文末參考文獻表使用「參考文獻條目」。若格式採用編號，在「論文中的引文編號」填寫分配給該文獻的號碼。',
      '選擇「複製引文」。如需註腳，在 Word 或 Google 文件中將游標放在相關文字之後，插入註腳，再將引文貼入註腳。使用一般貼上以保留斜體。若瀏覽器複製的是純文字，請對照預覽恢復斜體。',
    ],
    creator: 'Atlas Footnote Organiser 開發者',
    lawResearch: '東協環境、社會與治理法律研究',
    pageQuestion: 'Baron 的文章刊於第 193 至 200 頁。如何引用第 194 頁的內容？',
    compareStyles: '比較三種引註格式（英文）',
    training: '引註工作坊',
    reading: '指南與說明文件',
    student: '學生手冊（英文）',
    whitepaper: '白皮書（英文）',
    technical: '處理邏輯與函式參考（英文）',
    pdf: '下載 PDF 版白皮書',
    return: '開啟引文格式轉換工具',
  },
  th: {
    heading: 'วิธีใช้',
    intro: 'จัดทำรายการอ้างอิงจากสิ่งพิมพ์หรือเอกสารต้นฉบับ แล้ววางให้ถูกที่เพื่อให้ผู้อ่านค้นหาข้อความที่คุณอ้างได้',
    stepTitles: ['กรอกข้อมูลทีละแหล่ง', 'ตรวจสอบข้อมูลกับต้นฉบับ', 'เลือกรูปแบบและผลลัพธ์', 'คัดลอกรายการอ้างอิงลงในงานเขียน'],
    steps: [
      "วางรายการอ้างอิงฉบับเต็มหนึ่งรายการ เลือกรูปแบบและชนิดของผลลัพธ์ใน “แปลงเป็น” แล้วกด “แปลงทันที” หากต้องการกรอกข้อมูลเองหรือค้นหาด้วย DOI ให้เปิด “เครื่องมือป้อนข้อมูลเพิ่มเติม” นอกจากนี้ยังวางระเบียน BibTeX, RIS หรือ CSL-JSON ได้ครั้งละหนึ่งรายการ",
      'ตรวจสอบการสะกดและลำดับชื่อผู้แต่ง ชื่อเรื่อง และปีที่พิมพ์ ในช่อง “ช่วงหน้าของแหล่งที่มา” ให้กรอกหน้าแรกถึงหน้าสุดท้ายตามที่ตีพิมพ์ ส่วนช่อง “ตำแหน่งข้อความที่อ้าง” ให้ระบุหน้าที่อ้าง ย่อหน้า หรือมาตราที่เจาะจง',
      'เลือกรูปแบบที่กำหนดในงาน ใช้ “เชิงอรรถแบบเต็ม” เมื่ออ้างในเชิงอรรถครั้งแรก ใช้ “การอ้างอิงในเนื้อหา” ในตัวบท และใช้ “รายการบรรณานุกรม” ในรายการท้ายเรื่อง หากใช้ระบบตัวเลข ให้กรอกหมายเลขประจำแหล่งที่มานี้ในช่อง “หมายเลขในงานเขียน”',
      'เลือก “คัดลอกรายการอ้างอิง” หากใช้เชิงอรรถ ให้วางเคอร์เซอร์หลังข้อความที่เกี่ยวข้องใน Word หรือ Google เอกสาร แทรกเชิงอรรถ แล้ววางรายการที่คัดลอกลงในเชิงอรรถ ใช้คำสั่งวางตามปกติเพื่อคงตัวเอียงไว้ หากเบราว์เซอร์คัดลอกเป็นข้อความธรรมดา ให้ใส่ตัวเอียงตามที่เห็นในตัวอย่าง',
    ],
    creator: 'ผู้พัฒนา Atlas Footnote Organiser',
    lawResearch: 'งานวิจัยด้านกฎหมาย ESG ในอาเซียน',
    pageQuestion: 'บทความของ Baron อยู่ในหน้า 193–200 หากต้องการอ้างถึงข้อความในหน้า 194 จะเขียนอ้างอิงอย่างไร',
    compareStyles: 'เปรียบเทียบการอ้างอิง 3 รูปแบบ (ภาษาอังกฤษ)',
    training: 'อบรมเชิงปฏิบัติการเรื่องการอ้างอิง',
    reading: 'คู่มือและเอกสารประกอบ',
    student: 'คู่มือสำหรับนักศึกษา (ภาษาอังกฤษ)',
    whitepaper: 'เอกสารไวท์เปเปอร์ (ภาษาอังกฤษ)',
    technical: 'เอกสารอ้างอิงตรรกะและฟังก์ชัน (ภาษาอังกฤษ)',
    pdf: 'ดาวน์โหลดเอกสารไวท์เปเปอร์เป็นไฟล์ PDF',
    return: 'เปิดเครื่องมือจัดรูปแบบการอ้างอิง',
  },
  es: {
    heading: 'Instrucciones de uso',
    intro: 'Prepara la cita a partir de la publicación original y sitúala donde el lector pueda encontrar el pasaje que citas.',
    stepTitles: ['Introduce una fuente', 'Contrasta los datos con la publicación', 'Elige el estilo y el resultado', 'Copia la cita en tu trabajo'],
    steps: [
      "Pega una referencia completa, elige el estilo y el tipo de resultado en «Convertir a» y selecciona «Convertir ahora». En «Más herramientas de entrada» puedes introducir datos a mano o buscar por DOI. También puedes pegar un registro BibTeX, RIS o CSL-JSON.",
      'Verifica la grafía y el orden de los nombres, el título y el año. En «Páginas de la fuente», indica el intervalo completo de la publicación. En «Ubicación del pasaje citado», indica la página, el párrafo o la sección concreta.',
      'Elige el estilo exigido en tu trabajo. Usa «Nota al pie completa» para la primera nota, «Cita en el texto» en el cuerpo del trabajo y «Referencia bibliográfica» en la lista final. Si el estilo es numérico, introduce el número asignado a la fuente en «Número en tu trabajo».',
      'Selecciona «Copiar cita». Para citar en una nota al pie, sitúa el cursor tras el texto correspondiente en Word o Documentos de Google, inserta una nota al pie y pega la cita en ella. Usa el pegado normal para conservar las cursivas. Si el navegador copió texto sin formato, restablece las cursivas siguiendo la vista previa.',
    ],
    creator: 'Creador de Atlas Footnote Organiser',
    lawResearch: 'Investigación sobre la legislación ASG en la ASEAN',
    pageQuestion: 'El artículo de Baron ocupa las páginas 193 a 200. ¿Cómo citarías la página 194?',
    compareStyles: 'Comparar tres estilos (en inglés)',
    training: 'Talleres de citación',
    reading: 'Guías y documentación',
    student: 'Manual del estudiante (en inglés)',
    whitepaper: 'Libro blanco (en inglés)',
    technical: 'Referencia de la lógica y las funciones (en inglés)',
    pdf: 'Descargar el libro blanco en PDF',
    return: 'Abrir el formateador de citas',
  },
  fr: {
    heading: 'Mode d’emploi',
    intro: 'Établissez votre citation à partir de la publication originale et placez-la là où le lecteur pourra retrouver le passage cité.',
    stepTitles: ['Saisir une source', 'Vérifier les données dans la publication', 'Choisir le style et le résultat', 'Copier la citation dans le document'],
    steps: [
      "Collez une référence complète, choisissez le style et le type de résultat sous « Convertir en », puis sélectionnez « Convertir ». Les « Autres outils de saisie » permettent la saisie manuelle et la recherche par DOI. Vous pouvez aussi coller une notice BibTeX, RIS ou CSL-JSON.",
      'Vérifiez l’orthographe et l’ordre des noms, le titre et l’année. Dans « Pages de la source », indiquez la plage complète de pages de la publication. Dans « Emplacement du passage cité », précisez la page, le paragraphe ou la section que vous citez.',
      'Choisissez le style prescrit. Utilisez « Note de bas de page complète » pour la première note, « Citation dans le texte » dans le corps du travail et « Référence bibliographique » dans la liste finale. Pour un style numérique, indiquez le numéro attribué à la source dans « Numéro dans votre travail ».',
      'Sélectionnez « Copier la citation ». Pour une note, placez le curseur après le texte concerné dans Word ou Google Docs, insérez une note de bas de page, puis collez-y la citation. Utilisez le collage ordinaire pour conserver l’italique. Si le navigateur a copié du texte brut, rétablissez l’italique en vous aidant de l’aperçu.',
    ],
    creator: 'Créateur d’Atlas Footnote Organiser',
    lawResearch: 'Recherches sur le droit des enjeux ESG dans l’ASEAN',
    pageQuestion: 'L’article de Baron occupe les pages 193 à 200. Comment citeriez-vous la page 194\xa0?',
    compareStyles: 'Comparer trois styles (en anglais)',
    training: 'Ateliers de citation',
    reading: 'Guides et documentation',
    student: 'Manuel de l’étudiant (en anglais)',
    whitepaper: 'Livre blanc (en anglais)',
    technical: 'Référence sur la logique et les fonctions (en anglais)',
    pdf: 'Télécharger le livre blanc au format PDF',
    return: 'Ouvrir l’outil de mise en forme',
  },
  id: {
    heading: 'Cara menggunakan',
    intro: 'Susun sitasi dari terbitan aslinya, lalu tempatkan dalam tulisan agar pembaca dapat menemukan bagian yang Anda kutip.',
    stepTitles: ['Masukkan satu sumber', 'Cocokkan data dengan terbitan asli', 'Pilih gaya dan keluaran', 'Salin sitasi ke dalam tulisan'],
    steps: [
      "Tempel satu referensi lengkap, pilih gaya dan jenis keluaran di “Konversi ke”, lalu pilih “Konversi sekarang”. Buka “Alat masukan lainnya” untuk entri manual atau pencarian DOI. Anda juga dapat menempel satu rekaman BibTeX, RIS, atau CSL-JSON.",
      'Periksa ejaan dan urutan nama, judul, serta tahun terbit. Pada “Rentang halaman sumber”, masukkan halaman awal dan akhir sebagaimana tercantum dalam terbitan. Pada “Lokasi bagian yang dikutip”, masukkan halaman, paragraf, atau pasal yang Anda rujuk.',
      'Pilih gaya yang disyaratkan untuk tugas. Gunakan “Catatan kaki lengkap” untuk catatan pertama, “Sitasi dalam teks” untuk isi tulisan, dan “Entri daftar pustaka” untuk daftar di bagian akhir. Untuk gaya bernomor, isi “Nomor dalam tulisan Anda” dengan nomor yang diberikan kepada sumber tersebut.',
      'Pilih “Salin sitasi”. Untuk membuat catatan kaki, letakkan kursor setelah teks yang dirujuk dalam Word atau Google Dokumen, sisipkan catatan kaki, lalu tempel sitasi di dalamnya. Gunakan perintah tempel biasa agar huruf miring tetap terlihat. Jika peramban menyalin teks biasa, terapkan kembali huruf miring sesuai pratinjau.',
    ],
    creator: 'Pengembang Atlas Footnote Organiser',
    lawResearch: 'Penelitian hukum ESG di ASEAN',
    pageQuestion: 'Artikel Baron dimuat pada halaman 193–200. Bagaimana Anda mengutip halaman 194?',
    compareStyles: 'Bandingkan tiga gaya sitasi (bahasa Inggris)',
    training: 'Lokakarya sitasi',
    reading: 'Panduan dan dokumentasi',
    student: 'Buku panduan mahasiswa (bahasa Inggris)',
    whitepaper: 'Buku putih (bahasa Inggris)',
    technical: 'Referensi logika dan fungsi (bahasa Inggris)',
    pdf: 'Unduh buku putih dalam format PDF',
    return: 'Buka pemformat sitasi',
  },
  ar: {
    heading: 'طريقة الاستخدام',
    intro: 'أعدّ الاستشهاد بالرجوع إلى المنشور الأصلي، ثم ضعه في الموضع الذي يتيح للقارئ العثور على المقطع الذي تستشهد به.',
    stepTitles: ['أدخل مصدراً واحداً', 'طابق البيانات مع المنشور', 'اختر أسلوب التوثيق والمخرَج', 'انسخ الاستشهاد إلى بحثك'],
    steps: [
      "ألصق مرجعاً كاملاً واختر أسلوب التوثيق ونوع المخرَج من «تحويل إلى»، ثم اضغط «حوّل الآن». تتيح «أدوات إدخال إضافية» الإدخال اليدوي والبحث بمعرّف DOI. يمكنك أيضاً لصق تسجيلة واحدة بصيغة BibTeX أو RIS أو CSL-JSON.",
      'تحقّق من هجاء الأسماء وترتيبها، ومن العنوان وسنة النشر. في «نطاق صفحات المصدر» أدخل أول صفحة وآخر صفحة كما وردتا في المنشور. وفي «موضع النص المستشهَد به» حدّد الصفحة أو الفقرة أو المادة بعينها.',
      'اختر الأسلوب المطلوب في مقرّرك. استخدم «حاشية سفلية كاملة» للحاشية الأولى، و«استشهاد في المتن» داخل النص، و«مدخل في قائمة المراجع» في القائمة الختامية. في الأساليب الرقمية، أدخل الرقم المخصّص للمصدر في حقل «رقم المصدر في البحث».',
      'اختر «نسخ الاستشهاد». لإضافة حاشية في Word أو مستندات Google، ضع المؤشر بعد النص المعني، ثم أدرج حاشية سفلية وألصق الاستشهاد فيها. استخدم اللصق العادي للاحتفاظ بالخط المائل. إذا نسخ المتصفّح نصاً عادياً، فأعد تنسيق الخط المائل بالرجوع إلى المعاينة.',
    ],
    creator: 'مطوّر Atlas Footnote Organiser',
    lawResearch: 'أبحاث عن قوانين البيئة والمجتمع والحوكمة في دول آسيان',
    pageQuestion: 'يمتدّ مقال بارون من الصفحة 193 إلى الصفحة 200. كيف توثّق اقتباسًا من الصفحة 194؟',
    compareStyles: 'قارن بين ثلاثة أساليب للتوثيق (بالإنجليزية)',
    training: 'ورش عمل في توثيق المراجع',
    reading: 'الأدلة والوثائق',
    student: 'دليل الطالب (بالإنجليزية)',
    whitepaper: 'الورقة البيضاء (بالإنجليزية)',
    technical: 'مرجع منطق البرنامج ودوالّه (بالإنجليزية)',
    pdf: 'تنزيل الورقة البيضاء بصيغة PDF',
    return: 'فتح أداة تنسيق الاستشهادات',
  },
  pt: {
    heading: 'Como usar',
    intro: 'Prepare a citação a partir da publicação original e insira-a no local onde o leitor poderá encontrar o trecho citado.',
    stepTitles: ['Insira uma fonte', 'Confira os dados na publicação', 'Escolha o estilo e o resultado', 'Copie a citação para o trabalho'],
    steps: [
      "Cole uma referência completa, escolha o estilo e o tipo de resultado em «Converter para» e selecione «Converter agora». Em «Mais ferramentas de entrada», pode inserir os dados manualmente ou procurar pelo DOI. Também pode colar um registo BibTeX, RIS ou CSL-JSON.",
      'Verifique a grafia e a ordem dos nomes, o título e o ano de publicação. Em “Páginas da fonte”, insira o intervalo completo de páginas da publicação. Em “Localização do trecho citado”, indique a página, o parágrafo ou a seção específica.',
      'Escolha o estilo exigido no trabalho. Use “Nota de rodapé completa” para a primeira nota, “Citação no texto” no corpo do trabalho e “Referência bibliográfica” na lista final. Nos estilos numéricos, insira o número atribuído à fonte no campo “Número no seu trabalho”.',
      'Selecione “Copiar citação”. Para inserir uma nota no Word ou no Documentos Google, coloque o cursor após o texto pertinente, insira uma nota de rodapé e cole a citação nela. Use a colagem normal para preservar o itálico. Se o navegador copiou texto simples, aplique o itálico com base na pré-visualização.',
    ],
    creator: 'Criador do Atlas Footnote Organiser',
    lawResearch: 'Investigação sobre a legislação ESG na ASEAN',
    pageQuestion: 'O artigo de Baron ocupa as páginas 193 a 200. Como citaria a página 194?',
    compareStyles: 'Comparar três estilos (em inglês)',
    training: 'Oficinas de citação',
    reading: 'Guias e documentação',
    student: 'Manual do estudante (em inglês)',
    whitepaper: 'Livro branco (em inglês)',
    technical: 'Referência da lógica e das funções (em inglês)',
    pdf: 'Baixar o livro branco em PDF',
    return: 'Abrir o formatador de citações',
  },
});

const fields = ['heading', 'intro', 'stepTitles', 'steps', 'reading', 'student', 'whitepaper', 'technical', 'pdf', 'return', 'creator', 'lawResearch', 'pageQuestion', 'compareStyles', 'training'];
const isText = value => typeof value === 'string' && value.trim().length > 0;
const locales = Object.keys(languageNames);

if (Object.keys(helpText).length !== locales.length) {
  throw new Error('Quick-start and interface languages must match.');
}

for (const locale of locales) {
  const entry = helpText[locale];
  if (!entry || Object.keys(entry).length !== fields.length) {
    throw new Error(`Incomplete quick start: ${locale}`);
  }
  for (const field of fields) {
    const value = entry[field];
    if (field === 'steps' || field === 'stepTitles') {
      if (!Array.isArray(value) || value.length !== 4 || !value.every(isText)) {
        throw new Error(`Expected four translated steps in ${locale}.${field}`);
      }
      Object.freeze(value);
    } else if (!isText(value)) {
      throw new Error(`Missing quick-start text: ${locale}.${field}`);
    }
  }
  Object.freeze(entry);
}
