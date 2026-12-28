/**
 * Two calculations to make before an AI project: how many alarms are real when
 * the event is rare, and how good the answers must be when a person checks them.
 */

/** Share of alarms that are real, for a detector that is right in `accuracy` of both groups. */
const real = (share, accuracy) => (share * accuracy) / (share * accuracy + (1 - share) * (1 - accuracy));
console.log('Real alarms among all alarms');
console.table(Object.fromEntries([0.5, 0.1, 0.02, 0.005].map((share) => [`${share * 100}% of the cases`, Object.fromEntries([0.9, 0.95, 0.99].map((a) => [`${a * 100}% accuracy`, `${Math.round(real(share, a) * 100)}%`]))])));

/** Minutes for one case when a person checks every result and repairs the wrong ones. */
const assisted = ({ check, repair }, accuracy) => check + (1 - accuracy) * repair;
const TASKS = {
  'answer an e-mail': { manual: 6, check: 2, repair: 7 },
  'copy an invoice into a form': { manual: 3, check: 1.5, repair: 3.5 },
  'sort a message into a folder': { manual: 0.3, check: 0.25, repair: 0.4 },
  'review a contract clause': { manual: 15, check: 12, repair: 18 },
};
console.log('Minutes per case when a person checks everything');
console.table(Object.fromEntries(Object.entries(TASKS).map(([name, t]) => [name, {
  manual: t.manual, 'AI 80% right': +assisted(t, 0.8).toFixed(2), 'AI 95% right': +assisted(t, 0.95).toFixed(2), 'needed to save time': `${Math.round(Math.max(0, 1 - (t.manual - t.check) / t.repair) * 100)}%`,
}])));
