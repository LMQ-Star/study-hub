/* 人体解剖学 · 科目配置 */
(function () {
  "use strict";
  const list = window.STUDY_SUBJECT_CONFIGS = window.STUDY_SUBJECT_CONFIGS || {};
  list.anatomy = {
    id: "anatomy",
    order: 2,
    name: "人体解剖学",
    shortName: "解剖",
    icon: "解",
    brand: "解剖刷题",
    profileText: "沛沛专属",
    accent: "#1f6f5c",
    target: 40,
    examDate: "2026-12-23",
    dataUrl: "subjects/anatomy/data.js",
    legacyKey: "anatomy_review_v1",
    dataVersion: "2.0.18",
    hubTotal: 3197,
    stats: { items: 3197, source: 347, terms: 245, notes: 210, textbook: 109, memory: 101, sections: 12, chapters: 5 },
    labels: {
      chapterTitle: "按系统刷题",
      chapterShort: "系统",
      notes: "教材过关",
      memory: "速记"
    },
    features: {
      read: true,
      termGuess: true,
      mock: true,
      pomodoro: true,
      allBank: true,
      timeline: false,
      compare: false,
      cards: false
    }
  };
})();
