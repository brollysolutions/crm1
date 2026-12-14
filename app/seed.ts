import {
  type Row,
  type Mod,
  type Db,
  defaultPrefs,
  plus,
  sources,
  stages,
} from "./model";

export function initialize(demo: boolean): Db {
  const prefs = structuredClone(defaultPrefs);
  const rows: Row[] = [];
  if (!demo) return { rows, prefs, version: 0 };
  const me = prefs.me;
  prefs.owners.push("Ambica Rao", "Girish Kumar", "Devi Reddy", "Sanjay Gupta");
  const given =
    "Priya Arjun Sneha Karan Kavya Aditya Neha Rohan Anika Vikram Anjali Sameer Deepa Rahul Nisha Nikhil Aditi Kiran Divya Sagar Vani Surya Akshay Varun Abhi Leela Pooja Dhruv Asha Meera".split(
      " ",
    );
  const family =
    "Sharma Reddy Patel Mehta Nair Rao Kapoor Joshi Das Singh Iyer Menon Kumar Varma Bhat Shah Verma Gupta".split(
      " ",
    );
  const brands =
    "Aster|Nova|Vertex|Horizon|Greenleaf|Apex|BrightPath|Orbit|BluePeak|Summit|Nexus|Zenith|Helios|Vantage|Stellar|Meridian|Maple|Cedar|Coral|Lumen|Opal|Amber|Delta|Vivid|Sapphire|Mosaic|Vista|RainTree|Stonebridge|Cobalt|Pioneer|Greyline|Oakridge".split(
      "|",
    );
  const sectors = [
    "Healthcare",
    "Technologies",
    "Academy",
    "Foods",
    "Properties",
    "Solutions",
    "Hospitals",
    "Studios",
    "Ventures",
    "Digital",
  ];
  const company = (i: number) =>
    brands[i % brands.length] +
    " " +
    sectors[(i + Math.floor(i / brands.length)) % 10];
  const name = (i: number) =>
    given[i % given.length] +
    " " +
    family[(i + Math.floor(i / given.length)) % family.length];
  const owner = (i: number) => prefs.owners[i % 5];
  const email = (i: number) =>
    name(i).toLowerCase().replace(" ", ".") + i + "@example.com";
  const phone = (i: number) => "+91 00000 " + String(i + 12005);
  function add(
    mod: Mod,
    name: string,
    state: string,
    offset: number,
    extra: Partial<Row> = {},
  ) {
    const id = "sample" + (rows.length + 1),
      created =
        plus(offset) +
        "T" +
        String(8 + (rows.length % 10)).padStart(2, "0") +
        ":00:00";
    const r: Row = {
      id,
      mod,
      name,
      owner: me,
      created,
      state,
      history: [{ time: created, body: "Record created" }],
      ...extra,
    };
    rows.push(r);
    return r;
  }
  const contacts: Row[] = [],
    accounts: Row[] = [];
  for (let i = 0; i < 46; i++) {
    const account = add(
      "Accounts",
      company(i),
      i % 3 ? "Customer" : "Prospect",
      -120 + i,
      {
        owner: owner(i),
        industry: company(i).split(" ")[1],
        location: ["Hyderabad", "Bengaluru", "Mumbai", "Pune"][i % 4],
      },
    );
    accounts.push(account);
    contacts.push(
      add("Contacts", name(i + 150), "Active", -110 + i, {
        account: account.id,
        position: ["Director", "Founder", "Sales Manager", "Head of Marketing"][
          i % 4
        ],
        email: email(i + 150),
        phone: phone(i + 150),
        owner: owner(i),
      }),
    );
  }
  const leads: Row[] = [];
  for (let i = 0; i < 149; i++) {
    const d =
      i < 84
        ? 28 -
          2 *
            [3, 4, 3, 5, 8, 4, 5, 3, 7, 6, 4, 6, 8, 7, 11].flatMap((v, j) =>
              Array(v).fill(j),
            )[83 - i]
        : 30 + Math.floor(((i - 84) * 30) / 65);
    const r = add(
      "Leads",
      name(i),
      [
        "New",
        "Contacted",
        "Qualified",
        "New",
        "Follow-up",
        "Qualified",
        "Contacted",
        "Unqualified",
      ][i % 8],
      -d,
      {
        company: company(i + 54),
        email: email(i),
        phone: phone(i),
        owner: owner(i),
        source: sources[i % 9],
        location: "Hyderabad",
        description: [
          "Requested a call to discuss the next training batch.",
          "Interested in a marketing audit and monthly retainer.",
          "Looking for a quote for team training.",
          "Requested a follow-up after the initial meeting.",
        ][i % 4],
      },
    );
    r.created =
      plus(-d) + "T" + String(19 - (i % 11)).padStart(2, "0") + ":10:00";
    r.history[0].time = r.created;
    leads.push(r);
  }
  const deals: Row[] = [];
  function opportunity(i: number, stage: string, d: number, amt: number) {
    const index = i % 46,
      ac = accounts[index],
      ct = contacts[index];
    const closed = stage.includes("Closed");
    const rr = add(
      "Deals",
      ac.name.split(" ")[0] +
        " – " +
        [
          "Agency retainer",
          "Team training",
          "SEO campaign",
          "Website redesign",
          "Admissions campaign",
          "CRM rollout",
          "App development",
          "Annual renewal",
          "Content strategy",
        ][i % 9],
      stage,
      closed ? d - 12 : i % 3 === 0 ? -32 - i : -((i * 7) % 19),
      {
        account: ac.id,
        contact: ct.id,
        amount: amt,
        date: plus(closed ? d : (i % 27) + 1),
        owner: owner(index),
        closed: closed ? plus(d) : undefined,
        source: sources[i % 9],
        reason: stage === "Closed Lost" ? "Budget constraints" : undefined,
      },
    );
    if (closed)
      rr.history.unshift({
        time: rr.closed + "T11:00:00",
        body: "Stage changed to " + stage,
      });
    deals.push(rr);
  }
  let n = 0;
  [12, 9, 7, 5, 3].forEach((count, j) => {
    for (let i = 0; i < count; i++)
      opportunity(n++, stages[j], 0, 20000 + ((n * 11) % 25) * 3500);
  });
  [
    60, 115, 85, 162, 127, 212, 165, 135, 235, 194, 265, 198, 287, 235, 325, 32,
    65, 45, 100, 93, 122, 100, 160, 135, 152, 136, 115, 200, 155, 229,
  ].forEach((v, i) =>
    opportunity(
      n++,
      "Closed Won",
      -28 + 2 * (i % 15) - (i >= 15 ? 30 : 0),
      v * 1000,
    ),
  );
  for (let i = 0; i < 10; i++) opportunity(n++, "Closed Lost", -i * 4, 42000);
  const tasks = [
    "Follow up with Priya Sharma",
    "Send revised proposal",
    "Prepare sales presentation",
    "Review contract terms",
    "Schedule a product demo",
    "Confirm onboarding date",
    "Share course brochure",
    "Discuss renewal options",
    "Send meeting notes",
    "Review campaign brief",
    "Call about budget",
    "Confirm course selection",
  ];
  tasks.forEach((t, i) =>
    add("Tasks", t, "Not Started", [0, 0, 0, 1, 1, 2, 3, -1, 5, 6, 7, 8][i], {
      owner: i === 7 ? owner(1) : me,
      date: plus([0, 0, 0, 1, 1, 2, 3, -1, 5, 6, 7, 8][i]),
      time: ["10:30", "12:00", "15:30", "09:00", "13:00", "17:00"][i % 6],
      priority: ["High", "Medium", "High", "Low", "Medium"][i % 5],
      link: i === 0 ? leads[0].id : i === 6 ? leads[3].id : accounts[i - 1].id,
      created: plus(-9) + "T10:00:00",
    }),
  );
  [
    "Marketing strategy review",
    "Team training demo",
    "Contract discussion",
    "Campaign planning",
    "Client onboarding",
  ].forEach((s, i) => {
    add("Meetings", s, "Scheduled", -4, {
      date: plus(i),
      time: i % 2 ? "11:30" : "14:00",
      duration: 45,
      link: deals[i].id,
      location: "Conference room",
    });
    add(
      "Calls",
      "Call " + contacts[i].name,
      i === 4 ? "Completed" : "Scheduled",
      -4,
      { date: plus(i - 1), time: "16:00", duration: 20, link: contacts[i].id },
    );
  });
  [
    "Digital Marketing with AI",
    "Monthly marketing retainer",
    "Python for Juniors",
    "Website development",
    "Franchise package",
  ].forEach((s, i) => {
    const amount = [25000, 50000, 2000, 75000, 150000][i];
    const p = add("Products", s, "Active", -30, { amount });
    const extra = {
      quantity: 1,
      unit: amount,
      amount,
      link: accounts[i].id,
      product: p.id,
      date: plus(7 + i),
    };
    add("Quotes", s + " proposal", i % 2 ? "Draft" : "Sent", -5, extra);
    add(
      "Invoices",
      accounts[i].name + " • " + s,
      i % 2 ? "Paid" : "Unpaid",
      -2,
      { ...extra, link: accounts[i].id, paid: i % 2 ? amount : 0 },
    );
  });
  add("Cases", "Update billing contact", "Open", -1, {
    link: contacts[0].id,
    date: plus(1),
    priority: "Medium",
  });
  add("Cases", "Request for course access", "In Progress", -1, {
    link: contacts[2].id,
    date: plus(0),
    priority: "High",
  });
  const courses = [
    ["Digital Marketing with AI", 25000, me, "Hybrid", 30, -20, 70, "Ongoing"],
    [
      "Advanced SEO Masterclass",
      15000,
      me,
      "Online",
      25,
      10,
      55,
      "Open for Enrollment",
    ],
    [
      "Python for Juniors",
      8000,
      me,
      "Classroom",
      20,
      15,
      75,
      "Open for Enrollment",
    ],
  ] as const;
  const batches = courses.map(
    ([name, amount, trainer, location, seats, start, end, state]) =>
      add("Courses", name, state, -40, {
        amount,
        trainer,
        location,
        seats,
        date: plus(start),
        end: plus(end),
      }),
  );
  [
    [
      "Ananya Rao",
      "ananya.rao@example.com",
      "+91 90000 11001",
      0,
      25000,
      "In Progress",
    ],
    [
      "Karthik Reddy",
      "karthik.r@example.com",
      "+91 90000 11002",
      0,
      12500,
      "In Progress",
    ],
    [
      "Sneha Iyer",
      "sneha.iyer@example.com",
      "+91 90000 11003",
      1,
      5000,
      "Enrolled",
    ],
    [
      "Vikram Singh",
      "vikram.s@example.com",
      "+91 90000 11004",
      1,
      15000,
      "Enrolled",
    ],
    ["Aarav Mehta", "aarav.m@example.com", "+91 90000 11005", 2, 0, "Enrolled"],
  ].forEach(([name, email, phone, c, paid, state], i) => {
    const course = batches[c as number];
    add("Enrollments", name as string, state as string, -10 + i, {
      course: course.id,
      email: email as string,
      phone: phone as string,
      amount: course.amount,
      paid: paid as number,
      date: plus(-10 + i),
    });
  });
  return { rows, prefs, version: 0 };
}
