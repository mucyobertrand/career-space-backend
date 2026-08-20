/**
 * Seeds the database with the fixture data the app currently hardcodes in
 * `constants/index.ts`, so the API serves the same content the mobile app
 * already renders.
 *
 *   npm run db:seed
 *
 * Idempotent: content tables are cleared and rewritten, and the demo user is
 * upserted, so running it repeatedly converges rather than duplicating.
 *
 * Tasks are generated RELATIVE TO TODAY (exactly as the app does), so the
 * calendar always has something to show whenever you seed.
 */

import 'reflect-metadata';
import { hash as argon2Hash } from '@node-rs/argon2';
import { AppDataSource } from './data-source';
import {
  Accent,
  CatalogKind,
  FavoriteKind,
  JobLevel,
  JobType,
  Level,
  NotificationType,
  TaskMode,
} from '../common/enums';
import {
  CatalogItem,
  Category,
  Lesson,
  LessonProgress,
  PopularTag,
} from './entities/catalog.entity';
import {
  Favorite,
  Notification,
  PortfolioProject,
  Review,
} from './entities/engagement.entity';
import { Company, Job } from './entities/job.entity';
import { Task } from './entities/task.entity';
import { Cv, CvView, User } from './entities/user.entity';

const DEMO_EMAIL = 'bertrand@example.com';
const DEMO_PASSWORD = 'careerspace123!';
// Files are served from this machine by Nest's static handler, not a CDN.
const BASE = process.env.PUBLIC_BASE_URL ?? 'http://localhost:3000';
const CDN = `${BASE}/uploads`;

/** Local time on a day offset from today — mirrors the app's `dayOffset`. */
function at(offsetDays: number, hhmm: string): Date {
  const [h, m] = hhmm.split(':').map(Number);
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + offsetDays);
  d.setHours(h, m, 0, 0);
  return d;
}

const slug = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

async function main() {
  const ds = await AppDataSource.initialize();
  console.log('→ seeding…');

  // ── categories & tags ───────────────────────────────────────────
  const categoryRepo = ds.getRepository(Category);
  const categoryTitles = [
    'UX/UI Design',
    'Adobe Photoshop',
    'Adobe XD',
    'Java',
    'Lightroom',
    'Adobe Illustrator',
    'Coding',
    'Marketing',
    'Python',
    'Game dev',
    'Career',
  ];
  const categories = new Map<string, string>();
  for (const title of categoryTitles) {
    let row = await categoryRepo.findOne({ where: { title } });
    if (!row)
      row = await categoryRepo.save(
        categoryRepo.create({ title, slug: slug(title) }),
      );
    categories.set(title, row.id);
  }

  const popularTags = [
    'UX/UI',
    'Python',
    'Marketing',
    'Coding',
    'Game dev',
    'Java',
  ];
  const tagRepo = ds.getRepository(PopularTag);
  for (const [i, label] of popularTags.entries()) {
    const existing = await tagRepo.findOne({ where: { label } });
    if (existing) await tagRepo.update(existing.id, { position: i });
    else await tagRepo.save(tagRepo.create({ label, position: i }));
  }
  console.log(
    `  categories ${categories.size} · popular tags ${popularTags.length}`,
  );

  // ── demo user ───────────────────────────────────────────────────
  const userRepo = ds.getRepository(User);
  let user = await userRepo.findOne({ where: { email: DEMO_EMAIL } });
  if (!user) {
    user = await userRepo.save(
      userRepo.create({
        email: DEMO_EMAIL,
        username: 'bertrand',
        passwordHash: await argon2Hash(DEMO_PASSWORD),
        emailVerifiedAt: new Date(),
        name: 'Mucyo Bertrand',
        firstName: 'Bertrand',
        title: 'Product Designer',
        avatarUrl: `${CDN}/avatars/bertrand.png`,
        rating: 4.8,
        coursesCompleted: 12,
        hoursLearned: 348,
      }),
    );
  }

  const cvRepo = ds.getRepository(Cv);
  if (!(await cvRepo.findOne({ where: { userId: user.id } }))) {
    await cvRepo.save(
      cvRepo.create({
        userId: user.id,
        fileName: 'CV_Bertrand.pdf',
        url: `${CDN}/cv/bertrand.pdf`,
        views: 77,
      }),
    );
  }

  // CV view events so GET /me/analytics has a real series to aggregate.
  const cvViewRepo = ds.getRepository(CvView);
  await cvViewRepo.delete({ userId: user.id });
  const viewCounts = [45, 78, 65, 89, 52, 71, 94];
  await cvViewRepo.insert(
    viewCounts.flatMap((count, dayIdx) =>
      Array.from({ length: count }, () => ({
        userId: user!.id,
        viewedAt: at(dayIdx - 6, '12:00'),
      })),
    ),
  );
  console.log(`  user ${user.email}`);

  // ── catalog ─────────────────────────────────────────────────────
  type Seed = [
    CatalogKind,
    string,
    number,
    number,
    number,
    number,
    Accent,
    string,
    Level,
    string,
    [string, number, boolean][],
  ];

  const catalog: Seed[] = [
    [
      CatalogKind.Course,
      'UX/UI Designer',
      80000,
      8820,
      4.7,
      10000,
      Accent.Lime,
      'UX/UI Design',
      Level.Intermediate,
      'A complete path from research to polished interface. You will run interviews, map flows, build a design system, and ship three portfolio-ready case studies with feedback at every milestone.',
      [
        ['Research foundations', 130, true],
        ['Information architecture', 220, true],
        ['Wireframes that survive review', 245, false],
        ['Design systems in Figma', 380, false],
        ['Handoff and specs', 175, false],
      ],
    ],
    [
      CatalogKind.Course,
      'SMM & Marketing',
      40000,
      7500,
      4.9,
      30000,
      Accent.Coral,
      'Marketing',
      Level.Beginner,
      'Explore strategies, tools, and platforms to excel in today’s digital landscape. From SEO and social media to email campaigns and analytics, gain practical skills for success.',
      [
        ['Positioning and audience', 105, true],
        ['Content engines', 195, false],
        ['Paid acquisition basics', 270, false],
        ['Analytics and attribution', 230, false],
      ],
    ],
    [
      CatalogKind.Course,
      'Frontend with React',
      65000,
      5760,
      4.8,
      18000,
      Accent.Periwinkle,
      'Coding',
      Level.Intermediate,
      'Build production interfaces with React and TypeScript. Components, state, data fetching, routing, testing, and the performance work that separates a demo from a product.',
      [
        ['Components and props', 150, true],
        ['State and effects', 240, true],
        ['Data fetching patterns', 200, false],
        ['Testing components', 165, false],
        ['Performance profiling', 190, false],
      ],
    ],
    [
      CatalogKind.Course,
      'Python for Data',
      52000,
      6600,
      4.6,
      24000,
      Accent.Amber,
      'Python',
      Level.Beginner,
      'From syntax to shipping notebooks. Pandas, visualisation, and the statistics you actually need to answer a product question without overclaiming.',
      [
        ['Python essentials', 180, true],
        ['Pandas in anger', 315, false],
        ['Plotting that communicates', 160, false],
        ['Intro to modelling', 265, false],
      ],
    ],
    [
      CatalogKind.Course,
      'Game Dev with Unity',
      74000,
      7920,
      4.5,
      7000,
      Accent.LimeSoft,
      'Game dev',
      Level.Advanced,
      'Ship a small 3D game end to end. Scene setup, physics, input, animation state machines, and the build pipeline for desktop and mobile targets.',
      [
        ['Scenes and prefabs', 210, false],
        ['Physics and collisions', 250, false],
        ['Animation state machines', 300, false],
        ['Building for mobile', 225, false],
      ],
    ],
    [
      CatalogKind.Course,
      'Java Backend',
      69000,
      7680,
      4.4,
      11000,
      Accent.Purple,
      'Java',
      Level.Intermediate,
      'Spring Boot services from first endpoint to deployment. Persistence, transactions, auth, and the testing strategy that keeps a service refactorable.',
      [
        ['Spring Boot basics', 200, false],
        ['JPA and transactions', 340, false],
        ['Securing endpoints', 235, false],
        ['Integration testing', 255, false],
      ],
    ],
    [
      CatalogKind.Course,
      'Motion Design',
      43000,
      3840,
      4.9,
      6000,
      Accent.Gold,
      'UX/UI Design',
      Level.Intermediate,
      'Interface motion with intent. Easing, choreography, and the timing rules that make a transition feel instant rather than decorative.',
      [
        ['Easing and curves', 110, false],
        ['Choreographing screens', 160, false],
        ['Prototyping in Figma', 185, false],
      ],
    ],
    [
      CatalogKind.Course,
      'Product Analytics',
      38000,
      3480,
      4.7,
      9000,
      Accent.Ember,
      'Marketing',
      Level.Beginner,
      'Instrument a product, define metrics that resist gaming, and run experiments whose results you can defend in a review.',
      [
        ['Event taxonomy', 120, false],
        ['Funnels and retention', 190, false],
        ['Experiment design', 210, false],
      ],
    ],

    [
      CatalogKind.Lecture,
      'Figma components',
      10000,
      1560,
      4.9,
      9000,
      Accent.Lilac,
      'UX/UI Design',
      Level.Beginner,
      'Variants, properties, and nesting rules that keep a component library maintainable past the first fifty screens.',
      [
        ['Variants and properties', 80, true],
        ['Auto layout in depth', 130, false],
        ['Library publishing', 100, false],
      ],
    ],
    [
      CatalogKind.Lecture,
      'Design portfolio + 2 cases',
      30000,
      600,
      5.0,
      9000,
      Accent.Amber,
      'UX/UI Design',
      Level.Intermediate,
      'Structure two case studies that survive a hiring manager skimming them in ninety seconds, and a portfolio that frames them properly.',
      [
        ['Choosing the right projects', 60, true],
        ['Narrative structure', 135, true],
        ['Visual presentation', 150, false],
      ],
    ],
    [
      CatalogKind.Lecture,
      'Typography systems',
      12000,
      840,
      4.8,
      5000,
      Accent.Periwinkle,
      'UX/UI Design',
      Level.Intermediate,
      'Scales, rhythm, and pairing. How to pick three sizes that carry an entire product instead of the eleven you started with.',
      [
        ['Type scales', 90, false],
        ['Pairing and voice', 120, false],
      ],
    ],
    [
      CatalogKind.Lecture,
      'Accessible colour',
      9000,
      480,
      4.9,
      4000,
      Accent.LimeSoft,
      'UX/UI Design',
      Level.Beginner,
      'Contrast ratios, colour-blind safe palettes, and building a theme that holds up in both light and dark without a second design pass.',
      [
        ['Contrast in practice', 70, false],
        ['Palettes that survive dark mode', 110, false],
      ],
    ],
    [
      CatalogKind.Lecture,
      'Git for designers',
      8000,
      360,
      4.6,
      3000,
      Accent.Coral,
      'Coding',
      Level.Beginner,
      'Enough version control to collaborate with engineers confidently: branches, pull requests, and reading a diff.',
      [
        ['Branches and commits', 75, false],
        ['Pull requests', 65, false],
      ],
    ],
    [
      CatalogKind.Lecture,
      'User interviews',
      15000,
      1080,
      4.8,
      7000,
      Accent.Gold,
      'UX/UI Design',
      Level.Intermediate,
      'Recruiting, scripting, and the discipline of not leading the witness. Includes synthesis techniques for turning transcripts into decisions.',
      [
        ['Writing a script', 100, false],
        ['Running the session', 140, false],
        ['Synthesis', 120, false],
      ],
    ],

    [
      CatalogKind.OnTop,
      'Adobe Full course',
      10000,
      1560,
      4.9,
      9000,
      Accent.Coral,
      'Adobe Photoshop',
      Level.Beginner,
      'Photoshop, Illustrator and Lightroom fundamentals in one path, focused on the operations designers reach for daily.',
      [
        ['Photoshop essentials', 180, false],
        ['Illustrator paths', 160, false],
        ['Lightroom workflow', 130, false],
      ],
    ],
    [
      CatalogKind.OnTop,
      'Java Developer',
      30000,
      600,
      5.0,
      9000,
      Accent.LimeSoft,
      'Java',
      Level.Advanced,
      'An intensive refresher on the JVM, collections, concurrency, and the interview questions that actually get asked.',
      [
        ['Collections deep dive', 150, false],
        ['Concurrency', 200, false],
      ],
    ],
    [
      CatalogKind.OnTop,
      'Interview prep',
      20000,
      720,
      4.7,
      15000,
      Accent.Lime,
      'Career',
      Level.Intermediate,
      'Portfolio walkthroughs, whiteboard exercises, and negotiation. Mock sessions with written feedback after each round.',
      [
        ['Telling your story', 90, false],
        ['Live exercises', 180, false],
        ['Negotiation', 105, false],
      ],
    ],
    [
      CatalogKind.OnTop,
      'Freelance basics',
      18000,
      540,
      4.6,
      8000,
      Accent.Lilac,
      'Career',
      Level.Beginner,
      'Pricing, contracts, and scoping. The operational side of going independent that nobody teaches in a design course.',
      [
        ['Pricing your work', 110, false],
        ['Contracts and scope', 135, false],
      ],
    ],
  ];

  const itemRepo = ds.getRepository(CatalogItem);
  const lessonRepo = ds.getRepository(Lesson);
  const progressRepo = ds.getRepository(LessonProgress);

  // NOTE: deliberately no bulk delete here any more.
  //
  // The seed used to wipe catalog_items on every run, which cascaded away every
  // user's lesson progress and any favourite pointing at them. Now it upserts
  // by title, so re-seeding is safe once real users exist.

  for (const [
    i,
    [
      kind,
      title,
      price,
      minutes,
      rating,
      students,
      accent,
      cat,
      level,
      description,
      lessons,
    ],
  ] of catalog.entries()) {
    const existing = await itemRepo.findOne({ where: { title } });
    const item = await itemRepo.save(
      itemRepo.create({
        ...(existing ? { id: existing.id } : {}),
        kind,
        title,
        imageUrl: `${CDN}/catalog/${slug(title)}.png`,
        priceAmount: price,
        priceCurrency: 'USD',
        durationMinutes: minutes,
        rating,
        studentCount: students,
        accent,
        level,
        description,
        tags: popularTags.filter((t) =>
          `${title} ${cat}`.toLowerCase().includes(t.toLowerCase()),
        ),
        categoryId: categories.get(cat)!,
        position: i,
      }),
    );

    await lessonRepo.delete({ itemId: item.id });
    const saved = await lessonRepo.save(
      lessons.map(([lessonTitle, dur], idx) =>
        lessonRepo.create({
          itemId: item.id,
          title: lessonTitle,
          durationMinutes: dur,
          position: idx,
        }),
      ),
    );

    // Mark the lessons the fixture had as already done for the demo user.
    const done = saved
      .filter((_, idx) => lessons[idx][2])
      .map((lesson) =>
        progressRepo.create({
          userId: user!.id,
          lessonId: lesson.id,
          done: true,
        }),
      );
    if (done.length) await progressRepo.save(done);
  }
  console.log(`  catalog items ${catalog.length}`);

  // ── companies & jobs ────────────────────────────────────────────
  const companyRepo = ds.getRepository(Company);
  const companySeed: [string, string | null, string | null][] = [
    ['Google', null, 'logo-google'],
    ['iPhone', null, 'logo-apple'],
    ['Sky', `${CDN}/logos/sky.png`, null],
    ['Lsn Hayni', `${CDN}/logos/lsn-hayni.png`, null],
  ];
  const companies = new Map<string, string>();
  for (const [name, logoUrl, logoIcon] of companySeed) {
    let row = await companyRepo.findOne({ where: { name } });
    if (!row)
      row = await companyRepo.save(
        companyRepo.create({ name, logoUrl, logoIcon }),
      );
    else await companyRepo.update(row.id, { logoUrl, logoIcon });
    companies.set(name, row.id);
  }

  const jobRepo = ds.getRepository(Job);
  // Upsert rather than truncate — deleting jobs cascades away applications.

  const jobSeed: [
    string,
    string,
    string,
    string,
    JobType,
    JobLevel,
    number,
    number,
    string,
    number,
    Accent,
  ][] = [
    [
      'UX Designer',
      'Google',
      'California, USA',
      'We are looking for a talented UX Designer experienced in crafting intuitive user interfaces.',
      JobType.FullTime,
      JobLevel.Middle,
      120000,
      150000,
      'USD',
      2,
      Accent.Periwinkle,
    ],
    [
      'QA Engineer',
      'iPhone',
      'New York, USA',
      'Our company is looking for a professional QA Engineer. Hybrid work format and a pleasant office.',
      JobType.Hybrid,
      JobLevel.MiddlePlus,
      95000,
      130000,
      'USD',
      4,
      Accent.Amber,
    ],
    [
      'Junior UI Designer',
      'Sky',
      'London, UK',
      'We are here to drive digital communication through technology innovation within the Group Digital Engagement team.',
      JobType.Remotely,
      JobLevel.Junior,
      38000,
      46000,
      'GBP',
      7,
      Accent.Purple,
    ],
    [
      'Content Designer',
      'Lsn Hayni',
      'Warsaw, Poland',
      'Shape the words and structure behind a product used by millions across Central Europe.',
      JobType.FullTime,
      JobLevel.Senior,
      75000,
      92000,
      'EUR',
      3,
      Accent.Coral,
    ],
    [
      'Product Designer',
      'Google',
      'Zurich, Switzerland',
      'Own end-to-end design for a surface used daily by enterprise customers, from discovery to launch.',
      JobType.Hybrid,
      JobLevel.Senior,
      140000,
      170000,
      'CHF',
      5,
      Accent.Lime,
    ],
    [
      'Frontend Engineer',
      'iPhone',
      'Dublin, Ireland',
      'Build accessible, fast interfaces in React and TypeScript alongside a distributed platform team.',
      JobType.Remotely,
      JobLevel.Middle,
      78000,
      98000,
      'EUR',
      1,
      Accent.Lilac,
    ],
    [
      'Design Systems Lead',
      'Sky',
      'Manchester, UK',
      'Define and grow the component library that six product teams build on every day.',
      JobType.Hybrid,
      JobLevel.Senior,
      82000,
      105000,
      'GBP',
      6,
      Accent.LimeSoft,
    ],
    [
      'UX Researcher',
      'Lsn Hayni',
      'Berlin, Germany',
      'Run mixed-methods research and turn findings into decisions the whole org can act on.',
      JobType.FullTime,
      JobLevel.MiddlePlus,
      70000,
      88000,
      'EUR',
      14,
      Accent.Ember,
    ],
    [
      'Motion Designer',
      'Google',
      'Remote',
      'Craft interface motion for a design system adopted across dozens of surfaces.',
      JobType.Contract,
      JobLevel.Middle,
      85000,
      110000,
      'USD',
      3,
      Accent.Gold,
    ],
    [
      'Data Analyst',
      'iPhone',
      'Amsterdam, Netherlands',
      'Partner with product teams to define metrics, run experiments, and challenge weak conclusions.',
      JobType.Hybrid,
      JobLevel.Junior,
      52000,
      65000,
      'EUR',
      7,
      Accent.Periwinkle,
    ],
    [
      'Brand Designer',
      'Sky',
      'Milan, Italy',
      'Own campaign and brand expression across digital and print for the southern Europe market.',
      JobType.PartTime,
      JobLevel.Middle,
      48000,
      60000,
      'EUR',
      4,
      Accent.Amber,
    ],
    [
      'Mobile Engineer',
      'Lsn Hayni',
      'Lisbon, Portugal',
      'Ship React Native features to a large installed base, with a strong focus on performance.',
      JobType.Remotely,
      JobLevel.Senior,
      80000,
      100000,
      'EUR',
      5,
      Accent.Purple,
    ],
  ];

  // Look up existing jobs by title so re-seeding updates them in place rather
  // than creating duplicates (and without cascading away applications).
  const existingJobs = await jobRepo.find();
  const jobIdByTitle = new Map(existingJobs.map((j) => [j.title, j.id]));

  const jobs = await jobRepo.save(
    jobSeed.map(
      ([
        title,
        company,
        location,
        description,
        type,
        level,
        min,
        max,
        currency,
        daysAgo,
        accent,
      ]) =>
        jobRepo.create({
          ...(jobIdByTitle.has(title) ? { id: jobIdByTitle.get(title) } : {}),
          title,
          companyId: companies.get(company)!,
          location,
          description,
          type,
          level,
          salaryMin: min,
          salaryMax: max,
          salaryCurrency: currency,
          accent,
          postedAt: at(-daysAgo, '09:00'),
        }),
    ),
  );
  console.log(`  companies ${companies.size} · jobs ${jobs.length}`);

  // ── tasks (relative to today) ───────────────────────────────────
  const taskRepo = ds.getRepository(Task);
  await taskRepo.delete({ userId: user.id });

  const taskSeed: [
    string,
    number,
    string,
    string,
    number,
    TaskMode,
    boolean,
    number,
    Accent,
    string,
  ][] = [
    [
      'Interface Design',
      0,
      '09:00',
      '12:30',
      1,
      TaskMode.Online,
      true,
      1,
      Accent.Periwinkle,
      'Wireframe the onboarding flow and review the component inventory.',
    ],
    [
      'Portfolio Design',
      0,
      '14:00',
      '15:00',
      3,
      TaskMode.Online,
      false,
      2,
      Accent.Ember,
      'Draft the narrative for case study two and pick hero imagery.',
    ],
    [
      'Figures in Figma',
      0,
      '15:30',
      '17:30',
      2,
      TaskMode.InPerson,
      true,
      3,
      Accent.Lime,
      'Boolean operations, vector networks, and cleaning up imported SVGs.',
    ],
    [
      'Design Critique',
      1,
      '10:00',
      '11:00',
      1,
      TaskMode.Online,
      false,
      2,
      Accent.Amber,
      'Present the dashboard concept and collect structured feedback.',
    ],
    [
      'React Fundamentals',
      1,
      '13:00',
      '15:00',
      4,
      TaskMode.Online,
      true,
      3,
      Accent.Lilac,
      'Components, props, and the rules of hooks with live exercises.',
    ],
    [
      'User Interviews',
      2,
      '09:30',
      '11:30',
      2,
      TaskMode.InPerson,
      false,
      1,
      Accent.Purple,
      'Two moderated sessions, then a synthesis pass on the transcripts.',
    ],
    [
      'Type Scale Workshop',
      3,
      '11:00',
      '12:30',
      1,
      TaskMode.Online,
      true,
      2,
      Accent.Gold,
      'Build a modular scale and apply it to an existing screen.',
    ],
    [
      'Sprint Planning',
      4,
      '09:00',
      '10:00',
      2,
      TaskMode.Online,
      false,
      3,
      Accent.LimeSoft,
      'Scope the next two weeks and size the design debt backlog.',
    ],
    [
      'Motion Principles',
      5,
      '14:00',
      '16:00',
      3,
      TaskMode.Online,
      true,
      1,
      Accent.Coral,
      'Easing curves, duration budgets, and choreographing screen changes.',
    ],
    [
      'Portfolio Review',
      7,
      '10:00',
      '11:30',
      1,
      TaskMode.InPerson,
      false,
      2,
      Accent.Periwinkle,
      'One-to-one review with a mentor on the full portfolio.',
    ],
    [
      'Accessibility Audit',
      8,
      '13:30',
      '15:00',
      2,
      TaskMode.Online,
      true,
      3,
      Accent.Amber,
      'Contrast, focus order, and screen-reader labelling on the checkout.',
    ],
    [
      'Mock Interview',
      10,
      '15:00',
      '16:00',
      1,
      TaskMode.Online,
      false,
      1,
      Accent.Lime,
      'Full loop simulation with written feedback afterwards.',
    ],
    [
      'Design System Sync',
      12,
      '09:00',
      '10:30',
      2,
      TaskMode.Online,
      true,
      2,
      Accent.Lilac,
      'Token naming, versioning strategy, and deprecation policy.',
    ],
    [
      'Retro & Planning',
      14,
      '16:00',
      '17:00',
      3,
      TaskMode.InPerson,
      false,
      3,
      Accent.Purple,
      'What worked, what did not, and the commitments for next cycle.',
    ],
    [
      'Case Study Draft',
      -2,
      '11:00',
      '13:00',
      2,
      TaskMode.Online,
      false,
      2,
      Accent.Ember,
      'First full pass on the research and outcomes sections.',
    ],
    [
      'Figma Plugins',
      -4,
      '14:00',
      '15:30',
      1,
      TaskMode.Online,
      false,
      1,
      Accent.Gold,
      'Automating repetitive work with community and custom plugins.',
    ],
  ];

  await taskRepo.save(
    taskSeed.map(
      ([
        title,
        offset,
        start,
        end,
        count,
        mode,
        unread,
        art,
        accent,
        description,
      ]) =>
        taskRepo.create({
          userId: user!.id,
          title,
          description,
          startsAt: at(offset, start),
          endsAt: at(offset, end),
          taskCount: count,
          mode,
          unread,
          accent,
          illustrationPrimary: `vector-${art}`,
          illustrationSecondary: `vector-${art + 3}`,
        }),
    ),
  );
  console.log(`  tasks ${taskSeed.length}`);

  // ── notifications ───────────────────────────────────────────────
  const notificationRepo = ds.getRepository(Notification);
  await notificationRepo.delete({ userId: user.id });

  const notificationSeed: [string, NotificationType, boolean, number][] = [
    [
      'Hi, Bertrand! Just a reminder that you have one unfinished lecture - watch it now to complete your progress.',
      NotificationType.Reminder,
      false,
      0,
    ],
    [
      'You have a new unread message from your mentor, Aline.',
      NotificationType.Message,
      false,
      0,
    ],
    [
      'You received an award from our moderators and entered the top 100 students of our service. Congratulations - we are giving you 1000 rating points!',
      NotificationType.Award,
      false,
      0,
    ],
    [
      'A new UX Designer role at Google matches your profile. Salary range $120k - $150k.',
      NotificationType.Job,
      true,
      1,
    ],
    [
      'Your homework for "Figma components" was reviewed. Score: 92/100.',
      NotificationType.Reminder,
      true,
      1,
    ],
    [
      'Design Critique starts in 30 minutes. Join from the calendar tab.',
      NotificationType.Reminder,
      true,
      2,
    ],
    [
      'Your CV was viewed 12 times this week - up 55% from last week.',
      NotificationType.System,
      true,
      3,
    ],
    [
      'Three new lectures were added to the UX/UI Design category.',
      NotificationType.System,
      true,
      5,
    ],
  ];

  await notificationRepo.save(
    notificationSeed.map(([body, type, read, daysAgo]) =>
      notificationRepo.create({
        userId: user!.id,
        body,
        type,
        read,
        createdAt: at(-daysAgo, '10:00'),
      }),
    ),
  );
  console.log(`  notifications ${notificationSeed.length}`);

  // ── portfolio & reviews ─────────────────────────────────────────
  const portfolioRepo = ds.getRepository(PortfolioProject);
  await portfolioRepo.delete({ userId: user.id });
  const portfolioSeed: [string, string, string, Accent][] = [
    ['Fintech onboarding', 'UX/UI Design', '2025', Accent.Lime],
    ['Health tracker app', 'Mobile', '2025', Accent.Periwinkle],
    ['Design system v2', 'Systems', '2024', Accent.Amber],
    ['Marketplace redesign', 'UX/UI Design', '2024', Accent.Coral],
  ];
  await portfolioRepo.save(
    portfolioSeed.map(([title, category, year, accent], i) =>
      portfolioRepo.create({
        userId: user!.id,
        title,
        category,
        year,
        imageUrl: `${CDN}/portfolio/${slug(title)}.png`,
        accent,
        position: i,
      }),
    ),
  );

  const reviewRepo = ds.getRepository(Review);
  await reviewRepo.delete({ subjectId: user.id });
  const reviewSeed: [string, string, number, string, number][] = [
    [
      'Aline U.',
      'Design Mentor',
      5,
      'Bertrand consistently turns vague briefs into clear, testable flows. His critique notes are some of the most useful I receive.',
      14,
    ],
    [
      'Kevin M.',
      'Product Manager',
      5,
      'Fast, thorough, and unusually good at explaining a design decision to non-designers. Shipped two features ahead of schedule.',
      30,
    ],
    [
      'Sarah T.',
      'Frontend Engineer',
      4,
      'Great handoff quality - specs were complete and the component naming matched our codebase. Minor gaps on edge-case states.',
      60,
    ],
    [
      'Diane K.',
      'Course Instructor',
      5,
      'Top of the cohort. His portfolio case studies are the ones I now show as the reference example.',
      90,
    ],
  ];
  await reviewRepo.save(
    reviewSeed.map(([author, role, rating, text, daysAgo]) =>
      reviewRepo.create({
        subjectId: user!.id,
        author,
        role,
        rating,
        text,
        createdAt: at(-daysAgo, '12:00'),
      }),
    ),
  );
  console.log(
    `  portfolio ${portfolioSeed.length} · reviews ${reviewSeed.length}`,
  );

  // ── favorites (mirrors context/FavoritesContext.tsx INITIAL) ─────
  const favoriteRepo = ds.getRepository(Favorite);
  await favoriteRepo.delete({ userId: user.id });
  const favCourses = await itemRepo.find({
    where: [{ title: 'UX/UI Designer' }, { title: 'Frontend with React' }],
  });
  await favoriteRepo.save([
    ...favCourses.map((c) =>
      favoriteRepo.create({
        userId: user!.id,
        kind: FavoriteKind.Course,
        targetId: c.id,
      }),
    ),
    ...jobs.slice(0, 3).map((j) =>
      favoriteRepo.create({
        userId: user!.id,
        kind: FavoriteKind.Job,
        targetId: j.id,
      }),
    ),
  ]);

  console.log('\n✓ seed complete');
  console.log(`  sign in with  ${DEMO_EMAIL} / ${DEMO_PASSWORD}\n`);

  await ds.destroy();
}

main().catch(async (e) => {
  console.error('✗ seed failed:', e);
  process.exit(1);
});
