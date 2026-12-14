import type {
  Account,
  Bill,
  IncomeSource,
  MoneyEntry,
  MoneyRate,
  OffsiteBackupStatus,
  Pot,
  PotMove,
  SpendCategory,
  Wallet,
  BookWithDetails,
  Contact,
  CourseWithDetails,
  Event,
  Evidence,
  Find,
  GoalWithDetails,
  Habit,
  HabitCompletion,
  Idea,
  Interaction,
  KeyDate,
  LanguageCheck,
  Milestone,
  MonthlyReview,
  OpportunityWithDetails,
  Pin,
  PracticeActivity,
  PracticeSession,
  PracticeTest,
  PracticeTotals,
  Project,
  Reflection,
  Resource,
  Resume,
  Settings,
  Skill,
  Task,
  TaskCompletion,
  Term,
  UniLink,
  WeeklyReview,
} from '@hop/domain'

export type {
  OffsiteBackupStatus,
  Account,
  AccountStatus,
  BillingCycle,
  Currency,
  CefrLevel,
  CheckArea,
  CheckJudge,
  CheckMetrics,
  CheckMetricsByArea,
  LanguageCheck,
  LanguageExam,
  ListeningMode,
  LanguageSkill,
  LanguageTrack,
  PracticeActivity,
  PracticeArea,
  PracticeSession,
  PracticeSlot,
  PracticeTier,
  PracticeTest,
  PracticeTotals,
  BookFormat,
  BookLoan,
  BookStatus,
  BookWithDetails as Book,
  Language,
  ReadingEntry,
  Assessment,
  AssessmentType,
  ClassSlot,
  TimeSlot,
  CourseStatus,
  CourseWithDetails as Course,
  EventType,
  Find,
  FindKind,
  FindStatus,
  Idea,
  IdeaKind,
  IdeaStage,
  KeyDate,
  KeyDateKind,
  LetterGrade,
  Pin,
  PinKind,
  Playbook,
  Program,
  Resource,
  ResourceKind,
  Term,
  UniLink,
  Contact,
  ContactKind,
  Event,
  Evidence,
  EvidenceKind,
  GoalArea,
  GoalCriterion,
  GoalStatus,
  GoalWithDetails as Goal,
  Habit,
  HabitCompletion,
  HabitFacts,
  HabitUnit,
  Interaction,
  Milestone,
  MonthFacts,
  MonthlyReview,
  OpportunityActivity,
  OpportunityActivityType,
  OpportunityStage,
  OpportunityType,
  OpportunityWithDetails as Opportunity,
  Project,
  ProjectStatus,
  Reflection,
  Resume,
  Settings,
  Skill,
  SkillFocus,
  SkillLevel,
  SkillType,
  Task,
  TaskCompletion,
  TaskPriority,
  WeekFacts,
  WeeklyReview,
  WorkFacts,
  WorkMode,
  Bill,
  IncomeSource,
  MoneyEntry,
  MoneyEntryKind,
  MoneyRate,
  Pot,
  PotKind,
  PotMove,
  PotPriority,
  PotStatus,
  RateCurrency,
  SpendCategory,
  Wallet,
  WalletKind,
} from '@hop/domain'

/** Everything Hop shows, loaded once and kept current as changes are saved. */
export type HopData = {
  settings: Settings
  goals: GoalWithDetails[]
  tasks: Task[]
  /** Occurrences of repeating tasks ticked or skipped, for the last six weeks. */
  taskCompletions: TaskCompletion[]
  habits: Habit[]
  completions: HabitCompletion[]
  events: Event[]
  opportunities: OpportunityWithDetails[]
  projects: Project[]
  skills: Skill[]
  evidence: Evidence[]
  weeklyReviews: WeeklyReview[]
  monthlyReviews: MonthlyReview[]
  milestones: Milestone[]
  contacts: Contact[]
  interactions: Interaction[]
  resumes: Resume[]
  reflections: Reflection[]
  terms: Term[]
  courses: CourseWithDetails[]
  keyDates: KeyDate[]
  pins: Pin[]
  uniLinks: UniLink[]
  resources: Resource[]
  ideas: Idea[]
  finds: Find[]
  books: BookWithDetails[]
  practiceActivities: PracticeActivity[]
  /** The last PRACTICE_HISTORY_DAYS days. */
  practiceSessions: PracticeSession[]
  practiceTests: PracticeTest[]
  languageChecks: LanguageCheck[]
  /** Totals over everything ever logged, kept in step as sessions change. */
  practiceTotals: PracticeTotals
  accounts: Account[]
  wallets: Wallet[]
  moneyEntries: MoneyEntry[]
  moneyRates: MoneyRate[]
  incomeSources: IncomeSource[]
  bills: Bill[]
  spendCategories: SpendCategory[]
  pots: Pot[]
  potMoves: PotMove[]
  /** The last off-site backup run, read from the server's status file. */
  offsite: OffsiteBackupStatus
}
