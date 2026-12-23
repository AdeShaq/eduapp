// One brand, one file. Every page, mockup and logo file reads from here.
// The name is not final. Change `name` and re-render: nothing else holds it.
const spineCut = "V32.5H24A15 15 0 0 0 9 47.5V52.5A15 15 0 0 0 24 67.5H25V75";
const frame = (inner) => `M10 0H90A10 10 0 0 1 100 10V15A10 10 0 0 1 90 25H25${inner}H90A10 10 0 0 1 100 85V90A10 10 0 0 1 90 100H10A10 10 0 0 1 0 90V10A10 10 0 0 1 10 0Z`;
const bar = (x, l = 72) => `M${x + 10} 37.5H${x + l - 10}A10 10 0 0 1 ${x + l} 47.5V52.5A10 10 0 0 1 ${x + l - 10} 62.5H${x + 10}A10 10 0 0 1 ${x} 52.5V47.5A10 10 0 0 1 ${x + 10} 37.5Z`;

export const B = {
  name: null,
  idea: "The line that moved.",
  ideaMore: "The E is a day of classes. The bar in the middle is one class, and it has just moved.",
  // 100 x 100 box. Arms are 25 thick, corners 10, gaps 12.5. The bar always keeps its length and moves by 25, one arm.
  // onTime is the logo and matches the app icon. moved is for news: posters, alerts, motion. small is for 24 px and under.
  mark: {
    onTime: { frame: frame(spineCut), bar: bar(14) },
    moved: { frame: frame("V75"), bar: bar(39) },
    cancelled: { frame: frame("V75"), bar: "" },
    small: { frame: frame("V75"), bar: bar(33, 60) },
  },
  // share: how much of a layout each colour takes. on: colour of type on top.
  colours: [
    { name: "Biro blue", hex: "#2B45E0", share: 45, on: "#FFFFFF", from: "The pen in every student's pocket, and the app icon", use: "Covers, posters, the icon" },
    { name: "Foolscap", hex: "#ECECE9", share: 35, on: "#121212", from: "Exam paper under hall light", use: "Quiet pages. Our white" },
    { name: "Blackboard", hex: "#121212", share: 15, on: "#ECECE9", from: "The board at the front", use: "Type and dark pages" },
    { name: "Moved orange", hex: "#FF5B1F", share: 5, on: "#121212", from: "The bar in the icon", use: "Only what is new or has moved. Once per layout" },
  ],
  type: [
    { font: "Display", name: "Barlow Condensed Bold", tracking: -0.01, use: "Headlines, times, course codes" },
    { font: "Text", name: "Barlow Medium and SemiBold", tracking: 0, use: "Everything else, in sentence case" },
  ],
  voiceRule: "Say what changed, then where to be. Never blame anyone.",
  voice: [
    ["Class moved", "PHY 211 is now 2pm, Physics Lab 3.", "Kindly note the revised schedule."],
    ["Class cancelled", "No MTH 203 today. That hour is yours.", "Class has been cancelled."],
    ["Attendance closed", "Check-in has closed. Talk to your lecturer if you were in class.", "You were marked absent."],
    ["Code expired", "That code has run out. Ask for the new one on the screen.", "Error: invalid code."],
    ["Nothing on today", "No classes today. We'll tell you if that changes.", "No data found."],
  ],
};
