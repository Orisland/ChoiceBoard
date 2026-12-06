import { parseBoard, type Board } from "./board.js";

/** 与技能说明里的 Q2 同一道题，并带上后续两题，方便预览整轮。Q3 的方案带短标题，预览里能看到短标题的样子。 */
export const weightRoundInput = {
  title: "权重同一档",
  preamble: "排序规则本身不变。这一轮只定同一档怎么比，以及要不要顺便写出那个整数。",
  questions: [
    {
      id: "Q2",
      title: "最低权重和写出来的最小权重算不算同一档",
      selection: "single" as const,
      options: [
        {
          id: "1",
          text: "最低就是规格里的最小整数。写成这个数的插件，和没写权重的插件同一档，同一档按发现顺序。",
        },
        {
          id: "2",
          text: "没写的插件单独排在任何写出来的权重之后。写成最小整数的，仍比没写的更先加载。",
        },
      ],
      recommendation: {
        optionIds: ["1"],
        note: "用第 1 种。排序仍是一条规则：数值越大越先，相同则按发现顺序。具体整数不改变规则，这张票不选那个数。",
      },
    },
    {
      id: "Q3",
      title: "这张票要不要现在定最小整数的具体值",
      selection: "single" as const,
      options: [
        { id: "1", label: "只定怎么比", text: "不定。这张票只决定同一档怎么比，具体整数另说。" },
        { id: "2", label: "顺便定整数", text: "现在就定一个具体整数，写进规格。" },
      ],
      recommendation: {
        optionIds: ["1"],
        note: "用第 1 种。具体整数不改变规则，这张票不选那个数。",
      },
    },
    {
      id: "Q4",
      title: "同一档之内还要比较哪些情况",
      detail: "可以多选。没点到的情况就先不写进这张票。",
      selection: "multiple" as const,
      options: [
        { id: "1", text: "都写成同一个数字。" },
        { id: "2", text: "都没写权重。" },
        { id: "3", text: "一个写成最小整数，一个没写。" },
      ],
      recommendation: {
        optionIds: ["1", "2"],
        note: "用第 1 种和第 2 种。第 3 种已经在上一题里分开了。",
      },
    },
  ],
};

export const weightRound: Board = parseBoard(weightRoundInput);
