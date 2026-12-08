import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { weightRound } from "../src/example-board.js";
import { emptyAnswer, emptyReply } from "../src/reply.js";
import { DEFAULT_SETTINGS } from "../src/settings.js";
import {
  answer,
  card,
  cardTags,
  clickFlag,
  clickOption,
  clickTag,
  editorTags,
  find,
  focused,
  mount,
  press,
  stubLayout,
  typeInto,
  useDom,
} from "./view-test-kit.js";

useDom();

describe("设置", () => {
  it("进度那一行最左端是设置齿轮；设置默认收起，键盘说明收在里面", () => {
    const { root } = mount();
    const gear = find<HTMLButtonElement>(root, "[data-role='settings-toggle']");
    const settings = find(root, ".settings");
    assert.equal(find(root, ".toolbar").firstElementChild, gear);
    assert.equal(gear.getAttribute("aria-label"), "设置");
    assert.equal(gear.getAttribute("aria-expanded"), "false");
    assert.equal(settings.hidden, true);
    assert.match(settings.textContent ?? "", /数字键 1 到 6/);
    assert.match(settings.textContent ?? "", /Ctrl\+Enter 换行/);
    assert.equal(root.querySelector(".keyhint"), null);
  });

  it("点齿轮展开设置，再点收起；锁定作答时齿轮照样能点", () => {
    const { view, root } = mount();
    const gear = find<HTMLButtonElement>(root, "[data-role='settings-toggle']");
    const settings = find(root, ".settings");
    view.setLocked(true);
    assert.equal(gear.disabled, false);
    gear.click();
    assert.equal(gear.getAttribute("aria-expanded"), "true");
    assert.equal(settings.hidden, false);
    gear.click();
    assert.equal(gear.getAttribute("aria-expanded"), "false");
    assert.equal(settings.hidden, true);
  });

  it("关掉自动滚动后选好不再滚，改动交出去保存；读回来的设置会更新开关", (t) => {
    const scroll = stubLayout(t);
    const { view, root, settingsChanges } = mount();
    const toggle = find<HTMLInputElement>(root, "[data-role='auto-scroll']");
    assert.equal(toggle.checked, true);
    toggle.click();
    assert.deepEqual(settingsChanges, [{ autoScroll: false }]);
    clickOption(root, "Q2", "1");
    assert.equal(scroll.scrollBy.mock.callCount(), 0);

    view.applySettings({ ...DEFAULT_SETTINGS, autoScroll: true });
    assert.equal(toggle.checked, true);
    clickOption(root, "Q3", "1");
    assert.equal(scroll.scrollBy.mock.callCount(), 1);
    assert.equal(settingsChanges.length, 1);
  });

  it("打开时先用传进来的设置", (t) => {
    const scroll = stubLayout(t);
    const { root } = mount(weightRound, { settings: { ...DEFAULT_SETTINGS, autoScroll: false } });
    assert.equal(find<HTMLInputElement>(root, "[data-role='auto-scroll']").checked, false);
    clickOption(root, "Q2", "1");
    assert.equal(scroll.scrollBy.mock.callCount(), 0);
  });

  it("右置模式默认关；勾上后整块镜像、只交出这一项，取消后复原", () => {
    const { root, settingsChanges } = mount();
    const board = find(root, ".board");
    const toggle = find<HTMLInputElement>(root, "[data-role='mirror-right']");
    assert.equal(toggle.checked, false);
    assert.equal(board.classList.contains("is-mirrored"), false);
    toggle.click();
    assert.equal(board.classList.contains("is-mirrored"), true);
    toggle.click();
    assert.equal(board.classList.contains("is-mirrored"), false);
    assert.deepEqual(settingsChanges, [{ mirrorRight: true }, { mirrorRight: false }]);
  });

  it("右置模式开着时打开就是镜像的；读回来的设置关着时复原", () => {
    const { view, root } = mount(weightRound, { settings: { ...DEFAULT_SETTINGS, mirrorRight: true } });
    const board = find(root, ".board");
    assert.equal(board.classList.contains("is-mirrored"), true);
    view.applySettings({ ...DEFAULT_SETTINGS });
    assert.equal(board.classList.contains("is-mirrored"), false);
    assert.equal(find<HTMLInputElement>(root, "[data-role='mirror-right']").checked, false);
  });

  it("关掉 Enter 开关后，文本框里的 Enter 照常换行，不跳框也不提交", () => {
    const { root, calls, settingsChanges } = mount();
    find<HTMLInputElement>(root, "[data-role='enter-advance']").click();
    assert.deepEqual(settingsChanges, [{ enterAdvance: false }]);
    const supplement = find<HTMLTextAreaElement>(root, "[data-role='supplement']");
    supplement.focus();
    assert.equal(press(supplement, "Enter"), true);
    assert.equal(document.activeElement, supplement);
    assert.equal(calls.onSubmit, 0);
  });

  it("写进决策记录默认开、不在淡红框里；关掉只交出这一项，当前这块照常能提交", () => {
    const { root, settingsChanges } = mount();
    const toggle = find<HTMLInputElement>(root, "[data-role='write-records']");
    assert.equal(toggle.checked, true);
    assert.equal(toggle.closest(".is-danger"), null);
    assert.match(toggle.closest(".setting")?.textContent ?? "", /docs\/decisions/);
    toggle.click();
    assert.deepEqual(settingsChanges, [{ writeRecords: false }]);
    assert.equal(find<HTMLButtonElement>(root, "[data-role='submit']").disabled, false);
  });

  it("锁定作答时设置仍能改，包括自定义标签", () => {
    const { view, root } = mount();
    view.setLocked(true);
    assert.equal(find<HTMLInputElement>(root, "[data-role='auto-scroll']").disabled, false);
    assert.equal(find<HTMLInputElement>(root, "[data-role='tag-name']").disabled, false);
    assert.equal(find<HTMLButtonElement>(root, "[data-role='tag-add']").disabled, false);
  });

  it("自动采纳建议默认关，和它的轮数上限一起框在最后的淡红框里；勾上只交出改动，当前这块不动", () => {
    const { view, root, calls, settingsChanges } = mount();
    const toggle = find<HTMLInputElement>(root, "[data-role='auto-adopt']");
    assert.equal(toggle.checked, false);
    const zone = toggle.closest(".is-danger");
    assert.equal(zone, find(root, ".settings").lastElementChild);
    assert.ok(zone?.querySelector("[data-role='auto-adopt-limit']"));
    assert.match(zone?.textContent ?? "", /危险选项/);
    toggle.click();
    assert.deepEqual(settingsChanges, [{ autoAdopt: true }]);
    assert.deepEqual(answer(view, "Q2")?.optionIds, []);
    assert.equal(calls.onSubmit, 0);
    assert.equal(find<HTMLButtonElement>(root, "[data-role='submit']").disabled, false);
  });
});

describe("自动采纳的轮数上限", () => {
  it("默认 3 轮；改了只交出这一项，读回来的设置填进框里", () => {
    const { view, root, settingsChanges } = mount();
    const input = find<HTMLInputElement>(root, "[data-role='auto-adopt-limit']");
    assert.equal(input.value, "3");
    input.value = "6";
    input.dispatchEvent(new Event("change", { bubbles: true }));
    assert.deepEqual(settingsChanges, [{ autoAdoptLimit: 6 }]);
    view.applySettings({ ...DEFAULT_SETTINGS, autoAdoptLimit: 9 });
    assert.equal(input.value, "9");
  });
});

describe("淡蓝框提醒最后一次选择或编辑", () => {
  /** 带着标记的控件，按页面顺序。 */
  function touched(root: HTMLElement): Element[] {
    return [...root.querySelectorAll(".is-last-touched")];
  }

  it("默认打开；最后点过的方案、答法按钮、标签或采用建议的按钮带标记，同一时间只有一处", () => {
    const { root } = mount(weightRound, { settings: { ...DEFAULT_SETTINGS, tags: ["重要"] } });
    assert.equal(find(root, ".board").classList.contains("marks-last-touch"), true);
    assert.deepEqual(touched(root), []);
    clickOption(root, "Q2", "1");
    assert.deepEqual(touched(root), [find(card(root, "Q2"), "[data-option-id='1']")]);
    clickFlag(root, "Q3", "verify");
    assert.deepEqual(touched(root), [find(card(root, "Q3"), "[data-role='flag'][data-flag='verify']")]);
    clickTag(root, "Q3", "重要");
    assert.deepEqual(touched(root), [find(card(root, "Q3"), "[data-role='tag'][data-tag='重要']")]);
    const adopt = find(card(root, "Q4"), "[data-role='adopt']");
    adopt.click();
    assert.deepEqual(touched(root), [adopt]);
  });

  it("在文本框里写字，标记换到那个框；数字键选的方案也带标记", () => {
    const { root } = mount();
    clickOption(root, "Q2", "1");
    const note = find<HTMLTextAreaElement>(card(root, "Q2"), "[data-role='note']");
    typeInto(note, "理由");
    assert.deepEqual(touched(root), [note]);
    card(root, "Q3").focus();
    press(focused(), "2");
    assert.deepEqual(touched(root), [find(card(root, "Q3"), "[data-option-id='2']")]);
  });

  it("改设置、点复制不算；点「剩余全部采纳」时标在这个按钮上", () => {
    const { root } = mount();
    clickOption(root, "Q2", "1");
    const option = find(card(root, "Q2"), "[data-option-id='1']");
    find<HTMLInputElement>(root, "[data-role='auto-scroll']").click();
    find(root, "[data-role='copy']").click();
    assert.deepEqual(touched(root), [option]);
    const adoptRest = find(root, "[data-role='adopt-rest']");
    adoptRest.click();
    assert.deepEqual(touched(root), [adoptRest]);
  });

  it("「重新回答」清空和按建议整轮填回时，标记去掉", () => {
    const { view, root } = mount();
    clickOption(root, "Q2", "1");
    const restart = find(root, "[data-role='restart']");
    restart.click();
    restart.click();
    assert.deepEqual(touched(root), []);
    clickOption(root, "Q2", "1");
    view.fill({ ...emptyReply(), answers: [{ ...emptyAnswer("Q4"), optionIds: ["2"] }] });
    assert.deepEqual(touched(root), []);
  });

  it("在设置里关掉后整块不显示、只交出这一项；标记照记，再打开就看到最后那处", () => {
    const { root, settingsChanges } = mount();
    const board = find(root, ".board");
    const toggle = find<HTMLInputElement>(root, "[data-role='mark-last-touch']");
    assert.equal(toggle.checked, true);
    toggle.click();
    assert.equal(board.classList.contains("marks-last-touch"), false);
    clickOption(root, "Q2", "1");
    assert.deepEqual(touched(root), [find(card(root, "Q2"), "[data-option-id='1']")]);
    toggle.click();
    assert.equal(board.classList.contains("marks-last-touch"), true);
    assert.deepEqual(settingsChanges, [{ markLastTouch: false }, { markLastTouch: true }]);
  });

  it("传进来的设置关着时打开就不显示；读回来的设置打开时复原", () => {
    const { view, root } = mount(weightRound, { settings: { ...DEFAULT_SETTINGS, markLastTouch: false } });
    const board = find(root, ".board");
    assert.equal(board.classList.contains("marks-last-touch"), false);
    assert.equal(find<HTMLInputElement>(root, "[data-role='mark-last-touch']").checked, false);
    view.applySettings({ ...DEFAULT_SETTINGS });
    assert.equal(board.classList.contains("marks-last-touch"), true);
  });
});

describe("标签", () => {
  const tagged = { ...DEFAULT_SETTINGS, tags: ["重要", "回头再看"] };

  it("设置里没有标签时不显示标签行", () => {
    const { root } = mount();
    assert.equal(find(card(root, "Q2"), ".tag-row").hidden, true);
  });

  it("标签在答法按钮和它们的文本框下面单独一排，行首写「标签」；点上写进作答，再点取消，不算答了这题", () => {
    const { view, root } = mount(weightRound, { settings: tagged });
    const q2 = card(root, "Q2");
    const row = find(q2, ".tag-row");
    assert.equal(row.hidden, false);
    assert.equal(row.firstElementChild?.textContent, "标签");
    assert.deepEqual(
      [...row.querySelectorAll("[data-role='tag']")].map((node) => node.textContent),
      ["#重要", "#回头再看"],
    );
    const order = [...q2.children];
    assert.ok(order.indexOf(row) > order.indexOf(find(q2, "[data-mode-field='custom']")));
    assert.equal(row.nextElementSibling, find(q2, "[data-role='note']").closest(".field"));
    clickTag(root, "Q2", "回头再看");
    clickTag(root, "Q2", "重要");
    assert.deepEqual(answer(view, "Q2")?.tags, ["重要", "回头再看"]);
    clickTag(root, "Q2", "重要");
    assert.deepEqual(answer(view, "Q2")?.tags, ["回头再看"]);
    assert.equal(find(root, ".progress").textContent, "共 3 题 · 已答 0");
  });

  it("只点了标签的题，「剩余全部采纳」照样按建议填上，标签留着", () => {
    const { view, root } = mount(weightRound, { settings: tagged });
    clickTag(root, "Q2", "重要");
    find(root, "[data-role='adopt-rest']").click();
    assert.deepEqual(answer(view, "Q2")?.optionIds, ["1"]);
    assert.deepEqual(answer(view, "Q2")?.tags, ["重要"]);
  });

  it("在设置里加标签，每题马上多一个，整份交出去保存；按 Enter 也能加", () => {
    const { root, settingsChanges } = mount();
    const input = find<HTMLInputElement>(root, "[data-role='tag-name']");
    input.value = "重要";
    find(root, "[data-role='tag-add']").click();
    input.value = "#回头再看";
    assert.equal(press(input, "Enter"), false);
    assert.deepEqual(settingsChanges, [{ tags: ["重要"] }, { tags: ["重要", "回头再看"] }]);
    assert.equal(input.value, "");
    assert.deepEqual(editorTags(root), ["重要", "回头再看"]);
    assert.equal(find(card(root, "Q4"), ".tag-row").hidden, false);
    assert.deepEqual(cardTags(root, "Q4"), ["重要", "回头再看"]);
  });

  it("输入法确认候选词的 Enter 不加标签", () => {
    const { root, settingsChanges } = mount();
    const input = find<HTMLInputElement>(root, "[data-role='tag-name']");
    input.value = "重要";
    assert.equal(press(input, "Enter", { isComposing: true }), true);
    assert.deepEqual(settingsChanges, []);
  });

  it("删标签时，每题的这个标签连同点选一起去掉", () => {
    const { view, root, settingsChanges } = mount(weightRound, { settings: tagged });
    clickTag(root, "Q2", "重要");
    clickTag(root, "Q2", "回头再看");
    find(root, ".tag-list [data-role='tag-remove'][data-tag='重要']").click();
    assert.deepEqual(settingsChanges, [{ tags: ["回头再看"] }]);
    assert.deepEqual(editorTags(root), ["回头再看"]);
    assert.deepEqual(cardTags(root, "Q2"), ["回头再看"]);
    assert.deepEqual(answer(view, "Q2")?.tags, ["回头再看"]);
  });

  it("标签名不合规时说明原因，不交出改动；改对后提示消失", () => {
    const { root, settingsChanges } = mount(weightRound, { settings: tagged });
    const input = find<HTMLInputElement>(root, "[data-role='tag-name']");
    const notice = find(root, ".tag-notice");
    input.value = "重要";
    find(root, "[data-role='tag-add']").click();
    assert.deepEqual(settingsChanges, []);
    assert.equal(notice.hidden, false);
    assert.match(notice.textContent ?? "", /已经有「重要」了/);
    assert.equal(input.value, "重要");
    input.value = "待讨论";
    find(root, "[data-role='tag-add']").click();
    assert.equal(notice.hidden, true);
    assert.deepEqual(settingsChanges, [{ tags: ["重要", "回头再看", "待讨论"] }]);
  });

  it("读回来的设置更新面板里的标签和每题的标签行，还在的标签保留点选", () => {
    const { view, root } = mount(weightRound, { settings: tagged });
    clickTag(root, "Q2", "回头再看");
    view.applySettings({ ...DEFAULT_SETTINGS, tags: ["回头再看", "待讨论"] });
    assert.deepEqual(editorTags(root), ["回头再看", "待讨论"]);
    assert.deepEqual(cardTags(root, "Q3"), ["回头再看", "待讨论"]);
    assert.deepEqual(answer(view, "Q2")?.tags, ["回头再看"]);
  });

  it("锁定后标签按钮也锁住；这时在设置里新加的标签，画出来同样锁着", () => {
    const { view, root } = mount(weightRound, { settings: tagged });
    view.setLocked(true);
    assert.equal(find<HTMLButtonElement>(card(root, "Q2"), "[data-role='tag']").disabled, true);
    find<HTMLInputElement>(root, "[data-role='tag-name']").value = "待讨论";
    find(root, "[data-role='tag-add']").click();
    const buttons = () => [...card(root, "Q2").querySelectorAll<HTMLButtonElement>("[data-role='tag']")];
    assert.equal(buttons().length, 3);
    assert.equal(buttons().every((node) => node.disabled), true);
    view.setLocked(false);
    assert.equal(buttons().some((node) => node.disabled), false);
  });
});

describe("界面语言", () => {
  it("语言下拉排在设置最上面，第一项「跟随系统」带系统语言的本族名，其余是各语言本族写法", () => {
    const { root } = mount(weightRound, { systemLanguage: "de" });
    const select = find<HTMLSelectElement>(root, "[data-role='language']");
    const field = select.closest(".setting-language");
    assert.ok(field);
    assert.equal(find(root, ".settings").firstElementChild, field);
    assert.deepEqual(
      [...select.options].map((option) => [option.value, option.textContent]),
      [
        ["system", "跟随系统（Deutsch）"],
        ["zh-CN", "简体中文"],
        ["zh-TW", "繁體中文"],
        ["en", "English"],
        ["ja", "日本語"],
        ["fr", "Français"],
        ["de", "Deutsch"],
      ],
    );
    assert.equal(select.value, "system");
  });

  it("检测不到系统语言时，「跟随系统」显示回退的 English", () => {
    const { root } = mount(weightRound, { systemLanguage: null });
    const select = find<HTMLSelectElement>(root, "[data-role='language']");
    assert.equal(select.options[0]?.textContent, "跟随系统（English）");
  });

  it("打开时按传进来的设置选中具体语言", () => {
    const { root } = mount(weightRound, { settings: { ...DEFAULT_SETTINGS, language: "ja" } });
    assert.equal(find<HTMLSelectElement>(root, "[data-role='language']").value, "ja");
  });

  it("改语言只交出 language 一项，并告知外面重画", () => {
    let relayouts = 0;
    const { root, settingsChanges } = mount(weightRound, {
      systemLanguage: "de",
      onLanguageChange: () => void (relayouts += 1),
    });
    const select = find<HTMLSelectElement>(root, "[data-role='language']");
    select.value = "ja";
    select.dispatchEvent(new Event("change", { bubbles: true }));
    assert.deepEqual(settingsChanges, [{ language: "ja" }]);
    assert.equal(relayouts, 1);
  });

  it("读回来的设置更新下拉里选中的语言", () => {
    const { view, root } = mount();
    view.applySettings({ ...DEFAULT_SETTINGS, language: "fr" });
    assert.equal(find<HTMLSelectElement>(root, "[data-role='language']").value, "fr");
  });
});

describe("换语言整块重画", () => {
  it("snapshot 取下作答、锁定、面板展开和待复制的回答，restore 填回新界面", () => {
    const before = mount();
    clickOption(before.root, "Q2", "1");
    typeInto(find<HTMLTextAreaElement>(card(before.root, "Q2"), "[data-role='note']"), "理由");
    typeInto(find<HTMLTextAreaElement>(before.root, "[data-role='supplement']"), "附言");
    find<HTMLButtonElement>(before.root, "[data-role='settings-toggle']").click();
    before.view.showReply("待复制");
    before.view.setLocked(true);
    const snap = before.view.snapshot();

    const after = mount();
    after.view.restore(snap);
    assert.deepEqual(answer(after.view, "Q2")?.optionIds, ["1"]);
    assert.equal(find<HTMLTextAreaElement>(card(after.root, "Q2"), "[data-role='note']").value, "理由");
    assert.equal(find<HTMLTextAreaElement>(after.root, "[data-role='supplement']").value, "附言");
    assert.equal(find(after.root, ".settings").hidden, false);
    assert.equal(find(after.root, ".reply-wrap").hidden, false);
    assert.equal(find(after.root, ".reply").textContent, "待复制");
    assert.equal(find<HTMLButtonElement>(after.root, "[data-role='submit']").hidden, true);
    assert.equal(find<HTMLButtonElement>(after.root, "[data-role='revise']").hidden, false);
  });

  it("面板没展开、没显示回答、没锁定时，restore 后也都保持原样", () => {
    const before = mount();
    clickOption(before.root, "Q2", "1");
    const snap = before.view.snapshot();

    const after = mount();
    after.view.restore(snap);
    assert.deepEqual(answer(after.view, "Q2")?.optionIds, ["1"]);
    assert.equal(find(after.root, ".settings").hidden, true);
    assert.equal(find(after.root, ".reply-wrap").hidden, true);
    assert.equal(find<HTMLButtonElement>(after.root, "[data-role='submit']").hidden, false);
  });

  it("restore 保留没有 topic 的平常提示，例如「已复制」", () => {
    const before = mount();
    before.view.setStatus("已复制", "ok");
    const after = mount();
    after.view.restore(before.view.snapshot());
    assert.equal(find(after.root, "[data-role='status']").textContent, "已复制");
  });

  it("restore 不恢复缺项这类跟着卡片走的提示", () => {
    const before = mount();
    const gap = before.view.nextGap(before.view.collect(false));
    assert.ok(gap);
    before.view.showGap(gap);
    assert.notEqual(find(before.root, "[data-role='status']").textContent, "");
    const after = mount();
    after.view.restore(before.view.snapshot());
    assert.equal(find(after.root, "[data-role='status']").textContent, "");
  });
});
