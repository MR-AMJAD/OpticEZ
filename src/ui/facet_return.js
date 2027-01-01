/* Level 7 optional comparison. All powers in watts. Does not change the bench.
   Plane, uniform, lossless facet. See docs/FACET_RETURN.md for the derivation. */
(function (AT) {
  'use strict';
  const bare = ((1.45 - 1) / (1.45 + 1)) ** 2;
  function calculate(incident, idealGuided, wavelength, radius, curvature, angle, coated, isolated) {
    const reflectance = coated ? 0.001 : bare;
    // Project the reflected field onto the time reverse of the incident Gaussian.
    // Squaring the field doubles the phase slope and the phase curvature.
    const kw = 2 * Math.PI * radius / wavelength;
    const d = 1 + (kw * radius / (2 * curvature)) ** 2;
    const overlap = Math.exp(-((kw * angle) ** 2) / d) / d;
    const reflected = incident * reflectance;
    const guided = idealGuided * (1 - reflectance);
    const returned = reflected * overlap * (isolated ? 0.001 : 1);
    return { incident, guided, reflected, returned, reflectance, overlap };
  }
  function read(b, coated, isolated) {
    if (!b || b.levelId !== 7 || b.difficulty !== 'guided' || b.assessment) return null;
    const incident = b.beamAt(b.requiredEnd(), false).power;
    if (!(incident > 0)) return {incident:0, guided:0, reflected:0, returned:0};
    const lambda = b.cfg.laser.lambda;
    const dz = b.lensAt()[0].dz - b.info.zWaist;
    const q = {re:dz, im:Math.PI * b.info.ws ** 2 / lambda};
    return calculate(incident, b.face(1).power, lambda, AT.optics.qRadius(q, lambda),
      AT.optics.qCurvature(q), b.offsets()[1].rho, coated, isolated);
  }
  AT.facetReturn = {calculate, read};
  if (typeof document === 'undefined') return;
  const get = id => document.getElementById(id), box = get('facetLab');
  const ar = get('facetAR'), iso = get('facetIso');
  let current, language;
  const fields = ['incident','reflected','guided','returned'];
  function draw() {
    if (!current || !box.open) return;
    const p = read(current, ar.checked, iso.checked);
    if (!p) return;
    for (const k of fields) {
      const el = get('facet_' + k), v = p[k];
      const val = v > 0 && v < 1e-12 ? '< 1 pW' : AT.siPower(v,4);
      if (el.textContent !== val) el.textContent = val;
    }
    const ratio = ar.checked ? 'R = 0.100%' : 'R ≈ 3.37%';
    if (get('facetRatio').textContent !== ratio) get('facetRatio').textContent = ratio;
  }
  box.ontoggle = ar.onchange = iso.onchange = draw;
  AT.facetReturn.render = b => {
    const allow = b.levelId === 7 && b.difficulty === 'guided' && !b.assessment;
    if (!allow) {
      if (!box.hidden) {
        box.hidden = true; box.open = false;
        fields.forEach(k => { get('facet_' + k).textContent = ''; });
        ar.checked = iso.checked = false;
      }
      current = null;
      return;
    }
    current = b;
    box.hidden = false;
    if (language !== AT.T.code || !get('facetTitle').textContent) {
      language = AT.T.code;
      const labels = locales[language || 'en'] || locales.en;
      box.querySelectorAll('[data-facet]').forEach(el => { el.textContent = labels[el.dataset.facet]; });
    }
    draw();
  };
  const locales = {
    "en": ["Fiber back-reflection", "Compare a flat air–glass facet (n = 1.45) with an ideal coating. The meter above and score keep the original lossless model.", "AR coating · R = 0.1%", "Ideal isolator · 30 dB", "Incident at facet", "Reflected at facet", "Coupled into fiber", "Back in laser mode", "Adjust focus and mirror tilt. The total reflection can stay constant while the power returning in the laser mode changes.", "Calculated estimates. Isolation affects only the return path. Laser instability is not simulated."],
    "fr": ["Réflexion en retour", "Comparez une face plane air–verre (n = 1,45) avec un traitement idéal. Le wattmètre principal et le score gardent le modèle sans pertes.", "Antireflet · R = 0,1 %", "Isolateur idéal · 30 dB", "Puissance incidente", "Réfléchie à la face", "Couplée dans la fibre", "Retour dans le mode laser", "Réglez la mise au point et les miroirs. La réflexion totale peut rester constante alors que le retour dans le mode laser varie.", "Valeurs calculées. L’isolation agit seulement au retour. Les instabilités du laser ne sont pas simulées."],
    "de": ["Rückreflexion an der Faser", "Vergleichen Sie eine ebene Luft-Glas-Grenzfläche (n = 1,45) mit einer idealisierten Vergütung. Messgerät und Bewertung oben bleiben verlustfrei modelliert.", "Entspiegelung · R = 0,1 %", "Idealer Isolator · 30 dB", "Einfallende Leistung", "An der Stirnfläche reflektiert", "In die Faser eingekoppelt", "Zurück im Lasermodus", "Fokus und Spiegelneigung ändern. Die gesamte Reflexion kann konstant bleiben, während sich die Rückkopplung in die Lasermode ändert.", "Berechnete Werte. Der Isolator wirkt nur auf dem Rückweg. Laserinstabilität wird nicht simuliert."],
    "es": ["Reflexión en la fibra", "Compara una cara plana aire–vidrio (n = 1,45) con un recubrimiento idealizado. El medidor superior y la puntuación conservan el modelo sin pérdidas.", "Antirreflejo · R = 0,1 %", "Aislador ideal · 30 dB", "Potencia incidente", "Reflejada en la cara", "Acoplada a la fibra", "Retorno al modo láser", "Ajusta el enfoque y la inclinación de los espejos. La reflexión total puede permanecer constante mientras cambia el retorno al modo láser.", "Valores calculados. El aislador solo afecta al retorno. No se simula la inestabilidad del láser."],
    "zh-Hans": ["光纤端面反射", "比较平坦的空气–玻璃界面（折射率 1.45）和理想化的镀膜端面。上方功率计和评分仍采用无反射损耗模型。", "增透膜 · R = 0.1%", "理想隔离器 · 30 dB", "端面入射功率", "端面反射功率", "耦合进光纤的功率", "返回激光模式的功率", "调节焦点和反射镜倾角。即使总反射功率不变，耦合回激光模式的功率也可能变化。", "计算估值。隔离器仅作用于回程光，不模拟激光器的不稳定性。"],
    "ja": ["ファイバー端面の反射", "平面の空気・ガラス界面（屈折率 1.45）と理想化した反射防止膜を比較します。上の計器と採点は反射損失のないモデルのままです。", "反射防止膜 · R = 0.1%", "理想アイソレータ · 30 dB", "端面への入射光", "端面の反射光", "ファイバーへの結合光", "レーザーモードへの戻り光", "焦点とミラーの傾きを調整します。反射光の総量が一定でもレーザーモードへの戻り光は変わります。", "計算上の推定値です。アイソレータは戻り光のみに作用します。レーザーの不安定性は扱いません。"],
    "ko": ["광섬유 단면 반사", "평평한 공기–유리 경계면(굴절률 1.45)과 이상화한 코팅을 비교합니다. 위 측정기와 점수에는 기존 무손실 모델을 사용합니다.", "반사 방지 코팅 · R = 0.1%", "이상적인 광 아이솔레이터 · 30 dB", "단면 입사 광출력", "단면 반사 광출력", "광섬유 결합 광출력", "레이저 모드로 돌아온 광출력", "초점과 거울 기울기를 조절하세요. 총 반사량이 일정해도 레이저 모드로 돌아오는 양은 달라질 수 있습니다.", "계산 추정치입니다. 아이솔레이터는 귀환 경로에만 적용하며 레이저 불안정성은 모사하지 않습니다."],
    "fa": ["بازتاب از سر فیبر", "سطح تخت هوا و شیشه با ضریب شکست ۱٫۴۵ را با پوشش ایده‌آل مقایسه کنید. توان‌سنج بالا و امتیاز از مدل بدون تلفات استفاده می‌کنند.", "پوشش ضدبازتاب · ۰٫۱٪", "ایزولاتور ایده‌آل · ۳۰ دسی‌بل", "توان فرودی", "بازتاب از سطح", "توان واردشده به مد فیبر", "بازگشت به مد لیزر", "فوکوس و شیب آینه را تغییر دهید. حتی اگر توان بازتابی کل ثابت بماند، توان برگشتی به مد لیزر می‌تواند تغییر کند.", "مقادیر محاسباتی‌اند. ایزولاتور فقط در مسیر برگشت اثر دارد. ناپایداری لیزر شبیه‌سازی نمی‌شود."],
    "ar": ["الانعكاس من طرف الليف", "قارن سطحًا مستويًا بين الهواء والزجاج بمعامل انكسار ١٫٤٥ بسطح ذي طلاء مثالي. يبقى المقياس أعلاه والتقييم وفق النموذج دون فقد.", "طلاء مضاد للانعكاس · ٠٫١٪", "عازل مثالي · ٣٠ ديسيبل", "القدرة الساقطة", "القدرة المنعكسة عند السطح", "القدرة المقترنة بالليف", "القدرة العائدة إلى نمط الليزر", "غيّر التركيز وميل المرآة. قد تبقى القدرة المنعكسة الكلية ثابتة بينما تتغير القدرة العائدة إلى نمط الليزر.", "تقديرات حسابية. يؤثر العازل في مسار العودة فقط. لا تحاكي التجربة عدم استقرار الليزر."],
    "ur": ["فائبر کے سرے سے انعکاس", "ہوا اور شیشے کی ہموار سطح (ضریبِ انعطاف ۱٫۴۵) کا مثالی کوٹنگ سے موازنہ کریں۔ اوپر کا میٹر اور اسکور پہلے کی طرح نقصان کے بغیر شمار ہوتے ہیں۔", "انعکاس کم کرنے والی تہہ · ۰٫۱٪", "مثالی آئسولیٹر · ۳۰ ڈیسی بل", "سطح پر آنے والی طاقت", "سطح سے منعکس طاقت", "فائبر میں شامل طاقت", "لیزر موڈ میں واپس آنے والی طاقت", "فوکس اور آئینے کا جھکاؤ بدلیں۔ کل منعکس طاقت مستقل رہنے پر بھی لیزر موڈ میں لوٹنے والی طاقت بدل سکتی ہے۔", "یہ حسابی تخمینے ہیں۔ آئسولیٹر صرف واپسی کے راستے پر اثر ڈالتا ہے۔ لیزر کی عدم استحکام کی کیفیت شامل نہیں۔"],
  };
})(globalThis.AT);

