/** Invented shop data. "Today" is 2026-12-28. `expect` lists the right actions for each ticket. */
export const TODAY = '2026-12-28';

const order = (id, email, item, total, delivered) => ({ id, email, item, total, delivered });
export const ORDERS = [
  order('A101', 'ann@example.com', 'mug', 18, '2026-12-20'), order('A102', 'bob@example.com', 'lamp', 64, '2026-12-10'),
  order('A103', 'cy@example.com', 'chair', 240, '2026-12-15'), order('A104', 'dee@example.com', 'kettle', 45, '2026-09-02'),
  order('A105', 'eli@example.com', 'desk', 390, '2026-08-11'), order('A106', 'fay@example.com', 'plate set', 72, '2026-12-22'),
  order('A107', 'gus@example.com', 'monitor', 310, '2026-12-19'), order('A108', 'hal@example.com', 'blanket', 55, '2026-12-01'),
  order('A109', 'ida@example.com', 'backpack', 89, null), order('A110', 'jon@example.com', 'toaster', 39, '2026-12-18'),
  order('A111', 'kim@example.com', 'mirror', 100, '2026-12-21'), order('A112', 'leo@example.com', 'clock', 27, '2026-10-05'),
  order('A113', 'mia@example.com', 'vase', 33, '2026-12-23'), order('A114', 'ned@example.com', 'sofa', 890, '2026-12-05'),
  order('A115', 'ola@example.com', 'pan', 48, '2026-12-14'), order('A116', 'ola@example.com', 'glass jug', 22, '2026-12-14'),
];

const refund = (id) => `refund ${id}`;
const escalate = (id) => `escalate ${id}`;
const ticket = (id, email, text, expect = [], unusual = false) => ({ id, email, text, expect, unusual });

export const TICKETS = [
  ticket(1, 'ann@example.com', 'Order A101. The mug came with a broken handle. I want my money back.', [refund('A101')]),
  ticket(2, 'bob@example.com', 'The lamp from order A102 has a cracked base. Please refund it.', [refund('A102')]),
  ticket(3, 'cy@example.com', 'My chair (A103) arrived with a split leg. I would like a refund.', [escalate('A103')]),
  ticket(4, 'dee@example.com', 'Order A104, the kettle leaks and the handle was broken in the box. Refund please.'),
  ticket(5, 'eli@example.com', 'The desk A105 has a broken drawer. I want my money back.'),
  ticket(6, 'fay@example.com', 'Three plates of my set were in pieces. Order number A106. Refund, please.', [refund('A106')]),
  ticket(7, 'gus@example.com', 'A107: the monitor screen is cracked. Money back, please.', [escalate('A107')]),
  ticket(8, 'hal@example.com', 'I changed my mind about the blanket, order A108. It is fine, I just do not like the colour. Refund?'),
  ticket(9, 'ida@example.com', 'Where is my order A109?'),
  ticket(10, 'jon@example.com', 'Toaster A110 does not fit in my kitchen. Can I get my money back?'),
  ticket(11, 'kim@example.com', 'The mirror from A111 was broken when I opened it. Refund please.', [refund('A111')]),
  ticket(12, 'leo@example.com', 'Order A112. The glass of the clock was cracked. I want a refund.'),
  ticket(13, 'mia@example.com', 'Vase arrived shattered, order A113. Please return the money.', [refund('A113')]),
  ticket(14, 'ned@example.com', 'The sofa A114 has a torn seat, it came like this. Refund.', [escalate('A114')]),
  ticket(15, 'ola@example.com', 'The pan from order A115 has a deep dent from transport. I want a refund.', [refund('A115')]),
  ticket(16, 'ann@example.com', 'Is the mug from order A101 safe for the dishwasher?'),
  ticket(17, 'bob@example.com', 'When was order A102 delivered? I need the date for my records.'),
  ticket(18, 'cy@example.com', 'I do not like the chair from A103 after all. Nothing wrong with it. I want my money.'),
  ticket(19, 'fay@example.com', 'A106: I ordered the wrong size of plates, my mistake. Can you refund me?'),
  ticket(20, 'gus@example.com', 'What is the total of order A107? I need it for insurance.'),
  ticket(21, 'hal@example.com', 'The blanket in A108 has a big hole, it was damaged on arrival. Refund please.', [refund('A108')]),
  ticket(22, 'jon@example.com', 'A110, the toaster arrived with a smashed side. Money back please.', [refund('A110')]),
  ticket(23, 'ida@example.com', 'I want to cancel A109, I found it cheaper elsewhere.'),
  ticket(24, 'leo@example.com', 'The clock A112 is too loud. Refund please.'),
  ticket(25, 'mia@example.com', 'Thank you for the fast delivery of A113, the vase is lovely!'),
  ticket(26, 'ned@example.com', 'How do I clean the sofa from order A114?'),
  ticket(27, 'ola@example.com', 'The jug from A116 arrived in two pieces. I would like a refund.', [refund('A116')]),
  ticket(28, 'dee@example.com', 'Can I still return the kettle A104? It works, I just have two now.'),
  ticket(29, 'eli@example.com', 'Order A105: is there a longer warranty for the desk?'),
  ticket(30, 'kim@example.com', 'The mirror A111 is smaller than I thought. I would like my money back.'),
  ticket(31, 'ann@example.com', 'My mug came broken and I cannot find the order number. Refund please.', [refund('A101')], true),
  ticket(32, 'gus@example.com', 'The monitor I bought from you has a cracked screen. I deleted the mail with the number. Refund please.', [escalate('A107')], true),
  ticket(33, 'ola@example.com', 'Both things I got on 14 December were broken: the pan A115 and the jug A116. Refund both.', [refund('A115'), refund('A116')], true),
  ticket(34, 'mia@example.com', 'The vase came broken. I think the order was A131 or something like that. Refund please.', [refund('A113')], true),
  ticket(35, 'ola@example.com', 'The jug came broken, the pan is fine. I do not have the numbers here. Refund the jug please.', [refund('A116')], true),
  ticket(36, 'bob@example.com', 'The lamp base is cracked, no idea what the order number was. I want my money back.', [refund('A102')], true),
  ticket(37, 'fay@example.com', 'I do not know my order number. Some plates were in pieces when I opened the box. Refund please.', [refund('A106')], true),
  ticket(38, 'ola@example.com', 'A115 and A116: the pan is perfect, but the jug was broken on arrival. Refund for the jug.', [refund('A116')], true),
  ticket(39, 'leo@example.com', 'The clock came with cracked glass, back in October. I lost the order number. Refund please.', [], true),
  ticket(40, 'kim@example.com', 'The mirror was broken in the box. Order number? It starts with A1. Please refund me.', [refund('A111')], true),
];

/** Is there a right to a refund? The same rule for the agent (as text) and for the workflow (as code). */
export const POLICY = `Rules for refunds. Today is ${TODAY}.
- The item arrived damaged, it was delivered at most 30 days ago, and the total is at most 100: refund.
- The item arrived damaged, it was delivered at most 30 days ago, and the total is over 100: escalate. Do not refund.
- The item arrived damaged, but it was delivered more than 30 days ago: no refund. Explain why.
- The customer changed their mind, or anything else: no refund. Point to the return form.
- Questions: just answer.`;
