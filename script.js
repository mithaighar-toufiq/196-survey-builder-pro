"use strict";
/* OpinionDesk - #196 Survey Builder Pro (Advanced). Local-only demo. */
var LS_KEY = "opinionDesk196.v1";
var Q_TYPES = { text: "Text answer", mcq: "Multiple choice", rating: "Rating scale", yesno: "Yes / No" };

function esc(s) {
  return String(s == null ? "" : s)
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}
function uid() { return "id" + Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }
function $(id) { return document.getElementById(id); }

function seedData() {
  var q1 = uid(), q2 = uid(), q3 = uid(), q4 = uid();
  var s1 = {
    id: uid(), title: "Cafe Customer Feedback (sample)", status: "active",
    description: "Sample survey: tell us how your visit was. Takes about 1 minute.",
    createdAt: Date.now() - 300000,
    questions: [
      { id: q1, type: "rating", text: "How would you rate the food quality?", required: true, scale: 5, options: [] },
      { id: q2, type: "mcq", text: "How did you hear about us?", required: true, scale: 5, options: ["Friend or family", "Social media", "Walked by", "Online search"] },
      { id: q3, type: "yesno", text: "Would you visit again?", required: true, scale: 5, options: [] },
      { id: q4, type: "text", text: "Any suggestion for us?", required: false, scale: 5, options: [] }
    ]
  };
  var a1 = uid(), a2 = uid(), a3 = uid();
  var s2 = {
    id: uid(), title: "Work From Home Preferences (sample)", status: "active",
    description: "Sample survey about remote work habits.",
    createdAt: Date.now() - 200000,
    questions: [
      { id: a1, type: "mcq", text: "How many days a week do you work from home?", required: true, scale: 5, options: ["0", "1-2", "3-4", "5 or more"] },
      { id: a2, type: "rating", text: "Rate your home workspace comfort (1-10)", required: true, scale: 10, options: [] },
      { id: a3, type: "text", text: "What is your biggest remote-work challenge?", required: false, scale: 5, options: [] }
    ]
  };
  function resp(surveyId, answers, sample, daysAgo) {
    return { id: uid(), surveyId: surveyId, answers: answers, sample: !!sample, at: Date.now() - daysAgo * 86400000 };
  }
  var responses = [
    resp(s1.id, {}, true, 3), resp(s1.id, {}, true, 2), resp(s1.id, {}, true, 2),
    resp(s1.id, {}, true, 1), resp(s1.id, {}, true, 1), resp(s1.id, {}, true, 0),
    resp(s2.id, {}, true, 2), resp(s2.id, {}, true, 1), resp(s2.id, {}, true, 0)
  ];
  var cafeAnswers = [
    [5, "Friend or family", "Yes", "More seating please"],
    [4, "Social media", "Yes", ""],
    [5, "Walked by", "Yes", "Loved the biryani"],
    [3, "Online search", "No", "Service was slow"],
    [4, "Friend or family", "Yes", ""],
    [5, "Social media", "Yes", "Keep the prices same"]
  ];
  cafeAnswers.forEach(function (row, i) {
    responses[i].answers[q1] = row[0];
    responses[i].answers[q2] = row[1];
    responses[i].answers[q3] = row[2];
    responses[i].answers[q4] = row[3];
  });
  var wfhAnswers = [
    ["3-4", 8, "Internet cuts"],
    ["5 or more", 7, "Meetings all day"],
    ["1-2", 9, ""]
  ];
  wfhAnswers.forEach(function (row, i) {
    responses[6 + i].answers[a1] = row[0];
    responses[6 + i].answers[a2] = row[1];
    responses[6 + i].answers[a3] = row[2];
  });
  return { surveys: [s1, s2], responses: responses };
}

var state = load();
var editingId = null;
var draftQuestions = [];
var takingId = null;
var takeAnswers = {};

function load() {
  try {
    var raw = localStorage.getItem(LS_KEY);
    if (raw) {
      var parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.surveys) && Array.isArray(parsed.responses)) return parsed;
    }
  } catch (e) { /* storage unavailable */ }
  return seedData();
}
function save() {
  try { localStorage.setItem(LS_KEY, JSON.stringify(state)); } catch (e) { /* guarded */ }
}
function toast(msg) {
  var t = $("toast");
  t.textContent = msg;
  t.hidden = false;
  setTimeout(function () { t.hidden = true; }, 2600);
}
function surveyById(id) {
  for (var i = 0; i < state.surveys.length; i++) if (state.surveys[i].id === id) return state.surveys[i];
  return null;
}
function responsesFor(id) {
  return state.responses.filter(function (r) { return r.surveyId === id; });
}

/* ---------- validation ---------- */
function validateSurvey(data) {
  var errors = [];
  if (!data.title || data.title.trim().length < 3) errors.push("Title must be at least 3 characters.");
  if (["draft", "active", "closed"].indexOf(data.status) === -1) errors.push("Pick a valid status.");
  if (!Array.isArray(data.questions) || data.questions.length < 1) errors.push("Add at least one question.");
  (data.questions || []).forEach(function (q, i) {
    var n = i + 1;
    if (!q.text || !q.text.trim()) errors.push("Question " + n + ": text is empty.");
    if (!Q_TYPES[q.type]) errors.push("Question " + n + ": unknown type.");
    if (q.type === "mcq") {
      var opts = (q.options || []).map(function (o) { return String(o || "").trim(); }).filter(Boolean);
      if (opts.length < 2) errors.push("Question " + n + ": multiple choice needs at least 2 options.");
      var seen = {};
      opts.forEach(function (o) {
        if (seen[o.toLowerCase()]) errors.push("Question " + n + ": duplicate option \"" + o + "\".");
        seen[o.toLowerCase()] = true;
      });
    }
    if (q.type === "rating" && [5, 10].indexOf(parseInt(q.scale, 10)) === -1) {
      errors.push("Question " + n + ": rating scale must be 5 or 10.");
    }
  });
  return errors;
}
function normalizeSurvey(data, keepId) {
  return {
    id: keepId || uid(),
    title: String(data.title || "").trim(),
    status: data.status,
    description: String(data.description || "").trim(),
    createdAt: data.createdAt || Date.now(),
    questions: (data.questions || []).map(function (q) {
      return {
        id: q.id || uid(), type: q.type, text: String(q.text || "").trim(),
        required: !!q.required,
        scale: q.type === "rating" ? parseInt(q.scale, 10) || 5 : 5,
        options: q.type === "mcq"
          ? (q.options || []).map(function (o) { return String(o).trim(); }).filter(Boolean)
          : []
      };
    })
  };
}
function validateResponse(survey, answers) {
  var errors = [];
  survey.questions.forEach(function (q, i) {
    var v = answers[q.id];
    var empty = v === undefined || v === null || String(v).trim() === "";
    if (q.required && empty) errors.push("Question " + (i + 1) + " is required.");
    if (!empty && q.type === "rating") {
      var n = Number(v);
      if (!(n >= 1 && n <= q.scale)) errors.push("Question " + (i + 1) + ": rating must be 1-" + q.scale + ".");
    }
    if (!empty && q.type === "mcq" && q.options.indexOf(v) === -1) {
      errors.push("Question " + (i + 1) + ": pick one of the given options.");
    }
    if (!empty && q.type === "yesno" && ["Yes", "No"].indexOf(v) === -1) {
      errors.push("Question " + (i + 1) + ": answer Yes or No.");
    }
  });
  return errors;
}

/* ---------- analytics ---------- */
function analyzeQuestion(survey, question) {
  var resps = responsesFor(survey.id);
  var values = resps.map(function (r) { return r.answers[question.id]; })
    .filter(function (v) { return v !== undefined && v !== null && String(v).trim() !== ""; });
  var result = { answered: values.length, total: resps.length };
  if (question.type === "mcq" || question.type === "yesno") {
    var options = question.type === "yesno" ? ["Yes", "No"] : question.options;
    result.counts = options.map(function (opt) {
      var count = values.filter(function (v) { return v === opt; }).length;
      return { option: opt, count: count, percent: values.length ? Math.round((count / values.length) * 100) : 0 };
    });
  } else if (question.type === "rating") {
    var nums = values.map(Number).filter(function (n) { return !isNaN(n); });
    result.average = nums.length ? Math.round((nums.reduce(function (s, n) { return s + n; }, 0) / nums.length) * 100) / 100 : 0;
    result.distribution = [];
    for (var i = 1; i <= question.scale; i++) {
      var c = nums.filter(function (n) { return n === i; }).length;
      result.distribution.push({ value: i, count: c, percent: nums.length ? Math.round((c / nums.length) * 100) : 0 });
    }
  } else {
    result.texts = values.map(String);
  }
  return result;
}

/* ---------- rendering: survey list ---------- */
function renderHeaderStats() {
  $("statSurveys").textContent = state.surveys.length;
  $("statActive").textContent = state.surveys.filter(function (s) { return s.status === "active"; }).length;
  $("statResponses").textContent = state.responses.length;
  $("statQuestions").textContent = state.surveys.reduce(function (s, x) { return s + x.questions.length; }, 0);
}
function filteredSurveys() {
  var search = $("searchInput").value.trim().toLowerCase();
  var status = $("statusFilter").value;
  var sort = $("sortSelect").value;
  var list = state.surveys.filter(function (s) {
    if (status && s.status !== status) return false;
    if (search && (s.title + " " + s.description).toLowerCase().indexOf(search) === -1) return false;
    return true;
  });
  if (sort === "title") list.sort(function (a, b) { return a.title.localeCompare(b.title); });
  else if (sort === "responses") list.sort(function (a, b) { return responsesFor(b.id).length - responsesFor(a.id).length; });
  else list.sort(function (a, b) { return b.createdAt - a.createdAt; });
  return list;
}
function renderSurveys() {
  var list = filteredSurveys();
  $("surveyCount").textContent = "Showing " + list.length + " of " + state.surveys.length + " surveys";
  $("surveyEmpty").hidden = list.length > 0;
  $("surveyGrid").innerHTML = list.map(function (s) {
    var canTake = s.status === "active";
    return '<article class="card"><h3>' + esc(s.title) + "</h3>" +
      '<div class="tags"><span class="tag ' + esc(s.status) + '">' + esc(s.status) + "</span></div>" +
      "<p>" + esc(s.description || "No description.") + "</p>" +
      '<div class="meta">' + s.questions.length + " questions | " + responsesFor(s.id).length + " responses</div>" +
      '<div class="actions">' +
      '<button type="button" class="btn primary small" data-act="take" data-id="' + esc(s.id) + '"' +
      (canTake ? "" : " disabled title=\"Only active surveys take responses\"") + ">Take survey</button>" +
      '<button type="button" class="btn small" data-act="results" data-id="' + esc(s.id) + '">Results</button>' +
      '<button type="button" class="btn small" data-act="edit" data-id="' + esc(s.id) + '">Edit</button>' +
      '<button type="button" class="btn small" data-act="duplicate" data-id="' + esc(s.id) + '">Duplicate</button>' +
      '<button type="button" class="btn danger small" data-act="delete" data-id="' + esc(s.id) + '">Delete</button>' +
      "</div></article>";
  }).join("");
}

/* ---------- builder ---------- */
function blankQuestion(type) {
  return {
    id: uid(), type: type, text: "", required: true, scale: 5,
    options: type === "mcq" ? ["", ""] : []
  };
}
function questionEditorHtml(q, idx, total) {
  var extra = "";
  if (q.type === "mcq") {
    extra = q.options.map(function (o, oi) {
      return '<div class="opt-row"><input type="text" class="q-opt" value="' + esc(o) +
        '" placeholder="Option ' + (oi + 1) + '">' +
        '<button type="button" class="btn danger small q-opt-remove" data-oi="' + oi + '">Remove</button></div>';
    }).join("") + '<button type="button" class="btn small q-opt-add">+ Add option</button>';
  } else if (q.type === "rating") {
    extra = '<label>Scale<select class="q-scale">' +
      '<option value="5"' + (q.scale === 5 ? " selected" : "") + ">1 to 5</option>" +
      '<option value="10"' + (q.scale === 10 ? " selected" : "") + ">1 to 10</option></select></label>";
  } else if (q.type === "yesno") {
    extra = '<p class="muted">Respondents pick Yes or No.</p>';
  } else {
    extra = '<p class="muted">Respondents type a free-text answer.</p>';
  }
  return '<div class="q-editor" data-idx="' + idx + '">' +
    '<div class="q-editor-head"><strong>Question ' + (idx + 1) + " - " + esc(Q_TYPES[q.type]) + "</strong>" +
    '<span class="q-tools">' +
    '<button type="button" class="btn small q-up"' + (idx === 0 ? " disabled" : "") + ">Move up</button>" +
    '<button type="button" class="btn small q-down"' + (idx === total - 1 ? " disabled" : "") + ">Move down</button>" +
    '<button type="button" class="btn danger small q-remove">Remove</button></span></div>' +
    '<label>Question text *<input type="text" class="q-text" value="' + esc(q.text) + '" placeholder="Type the question"></label>' +
    extra +
    '<label class="check-line"><input type="checkbox" class="q-required"' + (q.required ? " checked" : "") + "> Required answer</label>" +
    "</div>";
}
function renderBuilder() {
  $("questionEditor").innerHTML = draftQuestions.map(function (q, i) {
    return questionEditorHtml(q, i, draftQuestions.length);
  }).join("");
  Array.prototype.forEach.call(document.querySelectorAll(".q-editor"), function (el, idx) {
    el.querySelector(".q-remove").addEventListener("click", function () {
      syncDraftFromDom();
      if (draftQuestions.length <= 1) { $("formError").textContent = "A survey needs at least one question."; return; }
      draftQuestions.splice(idx, 1);
      renderBuilder();
    });
    var up = el.querySelector(".q-up"), down = el.querySelector(".q-down");
    up.addEventListener("click", function () { moveQuestion(idx, -1); });
    down.addEventListener("click", function () { moveQuestion(idx, 1); });
    var addOpt = el.querySelector(".q-opt-add");
    if (addOpt) addOpt.addEventListener("click", function () {
      syncDraftFromDom();
      draftQuestions[idx].options.push("");
      renderBuilder();
    });
    Array.prototype.forEach.call(el.querySelectorAll(".q-opt-remove"), function (btn) {
      btn.addEventListener("click", function () {
        syncDraftFromDom();
        if (draftQuestions[idx].options.length <= 2) {
          $("formError").textContent = "Multiple choice needs at least 2 options.";
          return;
        }
        draftQuestions[idx].options.splice(parseInt(btn.getAttribute("data-oi"), 10), 1);
        renderBuilder();
      });
    });
  });
}
function moveQuestion(idx, dir) {
  syncDraftFromDom();
  var target = idx + dir;
  if (target < 0 || target >= draftQuestions.length) return;
  var tmp = draftQuestions[idx];
  draftQuestions[idx] = draftQuestions[target];
  draftQuestions[target] = tmp;
  renderBuilder();
}
function syncDraftFromDom() {
  Array.prototype.forEach.call(document.querySelectorAll(".q-editor"), function (el, idx) {
    var q = draftQuestions[idx];
    if (!q) return;
    q.text = el.querySelector(".q-text").value;
    q.required = el.querySelector(".q-required").checked;
    if (q.type === "mcq") {
      q.options = Array.prototype.map.call(el.querySelectorAll(".q-opt"), function (i) { return i.value; });
    }
    if (q.type === "rating") q.scale = parseInt(el.querySelector(".q-scale").value, 10);
  });
}
function resetBuilder() {
  editingId = null;
  $("builderTitle").textContent = "Build a survey";
  $("saveSurveyBtn").textContent = "Save survey";
  $("cancelEditBtn").hidden = true;
  $("surveyForm").reset();
  $("fStatus").value = "draft";
  $("formError").textContent = "";
  draftQuestions = [blankQuestion("mcq")];
  renderBuilder();
}
function startEdit(id) {
  var s = surveyById(id);
  if (!s) return;
  editingId = id;
  $("builderTitle").textContent = "Edit survey: " + s.title;
  $("saveSurveyBtn").textContent = "Save changes";
  $("cancelEditBtn").hidden = false;
  $("fTitle").value = s.title;
  $("fStatus").value = s.status;
  $("fDesc").value = s.description || "";
  $("formError").textContent = "";
  draftQuestions = JSON.parse(JSON.stringify(s.questions));
  renderBuilder();
  switchTab("builder");
}
function collectForm() {
  syncDraftFromDom();
  return {
    title: $("fTitle").value, status: $("fStatus").value, description: $("fDesc").value,
    questions: draftQuestions.map(function (q) {
      return { id: q.id, type: q.type, text: q.text, required: q.required, scale: q.scale, options: q.options };
    })
  };
}

/* ---------- take survey ---------- */
function openTake(id) {
  var s = surveyById(id);
  if (!s) return;
  if (s.status !== "active") { toast("Only active surveys can be taken."); return; }
  takingId = id;
  takeAnswers = {};
  $("takeTitle").textContent = s.title;
  $("takeDesc").textContent = s.description || "";
  $("takeError").textContent = "";
  $("takeForm").hidden = false;
  $("takeThanks").hidden = true;
  $("takeQuestions").innerHTML = s.questions.map(function (q, i) {
    var label = (i + 1) + ". " + esc(q.text) + (q.required ? ' <span class="req">*</span>' : "");
    var body = "";
    if (q.type === "text") {
      body = '<textarea class="take-text" data-qid="' + esc(q.id) + '" rows="3" placeholder="Your answer"></textarea>';
    } else if (q.type === "mcq" || q.type === "yesno") {
      var options = q.type === "yesno" ? ["Yes", "No"] : q.options;
      body = options.map(function (opt) {
        return '<label class="choice"><input type="radio" name="take-' + esc(q.id) + '" value="' + esc(opt) + '"> ' + esc(opt) + "</label>";
      }).join("");
    } else if (q.type === "rating") {
      var btns = "";
      for (var n = 1; n <= q.scale; n++) {
        btns += '<button type="button" class="rating-btn" data-qid="' + esc(q.id) + '" data-val="' + n + '">' + n + "</button>";
      }
      body = '<div class="rating-row">' + btns + "</div>" +
        '<div class="scale-labels"><span>1 = lowest</span><span>' + q.scale + " = highest</span></div>";
    }
    return '<div class="take-q"><span class="q-label">' + label + "</span>" + body + "</div>";
  }).join("");
  Array.prototype.forEach.call(document.querySelectorAll(".rating-btn"), function (btn) {
    btn.addEventListener("click", function () {
      var qid = btn.getAttribute("data-qid");
      takeAnswers[qid] = parseInt(btn.getAttribute("data-val"), 10);
      Array.prototype.forEach.call(document.querySelectorAll('.rating-btn[data-qid="' + qid + '"]'), function (b) {
        b.className = "rating-btn" + (b === btn ? " selected" : "");
      });
    });
  });
  $("takeOverlay").hidden = false;
}
function collectTakeAnswers(survey) {
  var answers = {};
  survey.questions.forEach(function (q) {
    if (q.type === "text") {
      var el = document.querySelector('.take-text[data-qid="' + q.id + '"]');
      answers[q.id] = el ? el.value.trim() : "";
    } else if (q.type === "rating") {
      answers[q.id] = takeAnswers[q.id] !== undefined ? takeAnswers[q.id] : "";
    } else {
      var checked = document.querySelector('input[name="take-' + q.id + '"]:checked');
      answers[q.id] = checked ? checked.value : "";
    }
  });
  return answers;
}
function submitResponse(survey, answers) {
  var errors = validateResponse(survey, answers);
  if (errors.length) return { ok: false, errors: errors };
  var response = { id: uid(), surveyId: survey.id, answers: answers, sample: false, at: Date.now() };
  state.responses.push(response);
  save();
  return { ok: true, response: response };
}

/* ---------- results ---------- */
function fmtDate(ts) {
  var d = new Date(ts);
  return d.toLocaleDateString() + " " + d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}
function renderResultsSelect(keep) {
  var cur = keep || $("resultsSelect").value;
  $("resultsSelect").innerHTML = state.surveys.map(function (s) {
    return '<option value="' + esc(s.id) + '">' + esc(s.title) + " (" + responsesFor(s.id).length + " responses)</option>";
  }).join("");
  if (surveyById(cur)) $("resultsSelect").value = cur;
}
function barRow(label, percent, right, alt) {
  return '<div class="bar-row"><span>' + esc(label) + '</span><div class="bar-track"><div class="bar-fill' +
    (alt ? " alt" : "") + '" style="width:' + percent + '%"></div></div><span>' + esc(right) + "</span></div>";
}
function renderResults() {
  renderResultsSelect();
  var s = surveyById($("resultsSelect").value);
  if (!s) {
    $("resultsBody").innerHTML = "";
    $("responseList").innerHTML = "";
    $("resultsEmpty").hidden = false;
    return;
  }
  var resps = responsesFor(s.id);
  $("resultsEmpty").hidden = resps.length > 0;
  $("resultsBody").innerHTML =
    '<p class="muted">' + resps.length + " response(s) | status: " + esc(s.status) +
    " | sample responses are labelled in the list below.</p>" +
    s.questions.map(function (q, i) {
      var a = analyzeQuestion(s, q);
      var inner = "";
      if (q.type === "mcq" || q.type === "yesno") {
        inner = a.counts.map(function (c, ci) {
          return barRow(c.option, c.percent, c.count + " (" + c.percent + "%)", ci % 2 === 1);
        }).join("");
      } else if (q.type === "rating") {
        inner = '<p><span class="big-average">' + a.average + '</span> <span class="muted">average of ' +
          a.answered + " rating(s), scale 1-" + q.scale + "</span></p>" +
          a.distribution.map(function (d) {
            return barRow(String(d.value), d.percent, d.count + " (" + d.percent + "%)", false);
          }).join("");
      } else {
        inner = a.texts.length
          ? '<ul class="text-answers">' + a.texts.map(function (t) { return "<li>" + esc(t) + "</li>"; }).join("") + "</ul>"
          : '<p class="muted">No text answers yet.</p>';
      }
      return '<div class="result-q"><h4>' + (i + 1) + ". " + esc(q.text) + "</h4>" +
        '<div class="qmeta">' + esc(Q_TYPES[q.type]) + " | " + a.answered + " of " + a.total + " answered</div>" +
        inner + "</div>";
    }).join("");
  var sorted = resps.slice().sort(function (a, b) { return b.at - a.at; });
  $("responseList").innerHTML = sorted.map(function (r) {
    var lines = s.questions.map(function (q) {
      var v = r.answers[q.id];
      var shown = v === undefined || v === null || String(v).trim() === "" ? "(no answer)" : String(v);
      return "<p><strong>" + esc(q.text) + "</strong> " + esc(shown) + "</p>";
    }).join("");
    return '<div class="response-item"><div class="rhead"><span>' + esc(fmtDate(r.at)) +
      (r.sample ? ' <span class="sample-tag">SAMPLE</span>' : "") + "</span>" +
      '<button type="button" class="btn danger small" data-del-response="' + esc(r.id) + '">Delete response</button></div>' +
      lines + "</div>";
  }).join("");
  Array.prototype.forEach.call(document.querySelectorAll("[data-del-response]"), function (btn) {
    btn.addEventListener("click", function () {
      state.responses = state.responses.filter(function (r) { return r.id !== btn.getAttribute("data-del-response"); });
      save(); renderAll(); toast("Response deleted.");
    });
  });
}

/* ---------- export / import ---------- */
function csvCell(v) {
  var s = String(v == null ? "" : v);
  return '"' + s.replace(/"/g, '""') + '"';
}
function buildCsv(survey) {
  var header = ["Response ID", "Submitted at", "Sample"].concat(survey.questions.map(function (q) { return q.text; }));
  var lines = [header.map(csvCell).join(",")];
  responsesFor(survey.id).slice().sort(function (a, b) { return a.at - b.at; }).forEach(function (r) {
    var row = [r.id, new Date(r.at).toISOString(), r.sample ? "sample" : "real"];
    survey.questions.forEach(function (q) {
      var v = r.answers[q.id];
      row.push(v === undefined || v === null ? "" : v);
    });
    lines.push(row.map(csvCell).join(","));
  });
  return lines.join("\n");
}
function download(filename, text, type) {
  try {
    var blob = new Blob([text], { type: type });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 500);
    return true;
  } catch (e) { return false; }
}
function slugify(s) {
  return String(s).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "survey";
}
function currentResultsSurvey() { return surveyById($("resultsSelect").value); }
function exportResponsesJson() {
  var s = currentResultsSurvey();
  if (!s) return "";
  var payload = { survey: s.title, exportedAt: new Date().toISOString(), responses: responsesFor(s.id) };
  var text = JSON.stringify(payload, null, 2);
  download(slugify(s.title) + "-responses.json", text, "application/json");
  $("exportMsg").textContent = "Exported " + responsesFor(s.id).length + " response(s) as JSON.";
  return text;
}
function exportResponsesCsv() {
  var s = currentResultsSurvey();
  if (!s) return "";
  var text = buildCsv(s);
  download(slugify(s.title) + "-responses.csv", text, "text/csv");
  $("exportMsg").textContent = "Exported " + responsesFor(s.id).length + " response(s) as CSV.";
  return text;
}
function exportSurveyJson() {
  var s = currentResultsSurvey();
  if (!s) return "";
  var text = JSON.stringify(s, null, 2);
  download(slugify(s.title) + "-survey.json", text, "application/json");
  $("exportMsg").textContent = "Survey definition exported as JSON (import it from the My Surveys tab).";
  return text;
}
function importSurvey() {
  var raw = $("importText").value.trim();
  if (!raw) { $("importMsg").textContent = "Paste survey JSON first."; return 0; }
  var parsed;
  try { parsed = JSON.parse(raw); } catch (e) {
    $("importMsg").textContent = "Import failed: that is not valid JSON.";
    return 0;
  }
  var errors = validateSurvey(parsed || {});
  if (errors.length) {
    $("importMsg").textContent = "Import failed: " + errors.join(" ");
    return 0;
  }
  var survey = normalizeSurvey(parsed);
  survey.id = uid();
  survey.status = "draft";
  survey.createdAt = Date.now();
  survey.questions.forEach(function (q) { q.id = uid(); });
  state.surveys.push(survey);
  save(); renderAll();
  $("importMsg").textContent = "Imported \"" + survey.title + "\" as a draft with no responses.";
  return 1;
}

function renderAll() {
  renderHeaderStats();
  renderSurveys();
  renderResults();
}

/* ---------- tabs & events ---------- */
function switchTab(name) {
  Array.prototype.forEach.call(document.querySelectorAll(".tab"), function (t) {
    t.className = "tab" + (t.getAttribute("data-tab") === name ? " active" : "");
  });
  ["surveys", "builder", "results"].forEach(function (n) {
    $("tab-" + n).className = "panel" + (n === name ? " active" : "");
  });
}
function init() {
  Array.prototype.forEach.call(document.querySelectorAll(".tab"), function (t) {
    t.addEventListener("click", function () { switchTab(t.getAttribute("data-tab")); });
  });
  ["searchInput", "statusFilter", "sortSelect"].forEach(function (id) {
    $(id).addEventListener("input", renderSurveys);
    $(id).addEventListener("change", renderSurveys);
  });
  $("newSurveyBtn").addEventListener("click", function () { resetBuilder(); switchTab("builder"); });
  $("surveyGrid").addEventListener("click", function (ev) {
    var btn = ev.target.closest ? ev.target.closest("[data-act]") : null;
    if (!btn || btn.disabled) return;
    var id = btn.getAttribute("data-id");
    var act = btn.getAttribute("data-act");
    if (act === "take") openTake(id);
    else if (act === "results") { renderResultsSelect(id); renderResults(); switchTab("results"); }
    else if (act === "edit") startEdit(id);
    else if (act === "duplicate") {
      var s = surveyById(id);
      if (s) {
        var copy = normalizeSurvey(JSON.parse(JSON.stringify(s)));
        copy.id = uid();
        copy.title = s.title + " (copy)";
        copy.status = "draft";
        copy.createdAt = Date.now();
        copy.questions.forEach(function (q) { q.id = uid(); });
        state.surveys.push(copy); save(); renderAll(); toast("Survey duplicated as draft (no responses copied).");
      }
    } else if (act === "delete") {
      var survey = surveyById(id);
      if (survey && confirm("Delete survey \"" + survey.title + "\" and its " + responsesFor(id).length + " response(s)?")) {
        state.surveys = state.surveys.filter(function (x) { return x.id !== id; });
        state.responses = state.responses.filter(function (r) { return r.surveyId !== id; });
        save(); renderAll(); toast("Survey deleted.");
      }
    }
  });
  Array.prototype.forEach.call(document.querySelectorAll("[data-add-q]"), function (btn) {
    btn.addEventListener("click", function () {
      syncDraftFromDom();
      draftQuestions.push(blankQuestion(btn.getAttribute("data-add-q")));
      renderBuilder();
    });
  });
  $("cancelEditBtn").addEventListener("click", resetBuilder);
  $("surveyForm").addEventListener("submit", function (ev) {
    ev.preventDefault();
    var data = collectForm();
    var errors = validateSurvey(data);
    if (errors.length) { $("formError").textContent = errors.join(" "); return; }
    $("formError").textContent = "";
    if (editingId) {
      var existing = surveyById(editingId);
      var updated = normalizeSurvey(data, editingId);
      updated.createdAt = existing ? existing.createdAt : Date.now();
      state.surveys = state.surveys.map(function (s) { return s.id === editingId ? updated : s; });
      toast("Survey updated.");
    } else {
      state.surveys.push(normalizeSurvey(data));
      toast("Survey created.");
    }
    save(); renderAll(); resetBuilder(); switchTab("surveys");
  });
  $("importBtn").addEventListener("click", importSurvey);
  $("resultsSelect").addEventListener("change", renderResults);
  $("exportJsonBtn").addEventListener("click", exportResponsesJson);
  $("exportCsvBtn").addEventListener("click", exportResponsesCsv);
  $("exportSurveyBtn").addEventListener("click", exportSurveyJson);
  $("closeTakeBtn").addEventListener("click", function () { $("takeOverlay").hidden = true; });
  $("thanksCloseBtn").addEventListener("click", function () { $("takeOverlay").hidden = true; });
  $("thanksResultsBtn").addEventListener("click", function () {
    $("takeOverlay").hidden = true;
    renderResultsSelect(takingId);
    renderResults();
    switchTab("results");
  });
  $("takeForm").addEventListener("submit", function (ev) {
    ev.preventDefault();
    var s = surveyById(takingId);
    if (!s) return;
    var result = submitResponse(s, collectTakeAnswers(s));
    if (!result.ok) { $("takeError").textContent = result.errors.join(" "); return; }
    $("takeError").textContent = "";
    $("takeForm").hidden = true;
    $("takeThanks").hidden = false;
    renderAll();
  });
  resetBuilder();
  renderAll();
}
document.addEventListener("DOMContentLoaded", init);

window.SurveyApp = {
  getState: function () { return state; },
  validateSurvey: validateSurvey,
  validateResponse: validateResponse,
  analyzeQuestion: analyzeQuestion,
  buildCsv: buildCsv,
  openTake: openTake,
  submitResponse: submitResponse,
  importSurvey: importSurvey,
  exportResponsesJson: exportResponsesJson,
  exportResponsesCsv: exportResponsesCsv,
  responsesFor: responsesFor
};
