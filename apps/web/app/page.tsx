import Link from "next/link";
import { ROUTES } from "@veriloom/shared-config";
import {
  ArrowRight,
  BadgeCheck,
  BarChart3,
  Briefcase,
  Building2,
  Check,
  CheckCircle2,
  ChevronRight,
  ClipboardCheck,
  Code2,
  GraduationCap,
  LayoutDashboard,
  Menu,
  Search,
  ShieldCheck,
  Sparkles,
  UserRound,
  Users,
} from "lucide-react";

const navLinks = [
  { label: "Features", href: "#features" },
  { label: "How It Works", href: "#how-it-works" },
  { label: "For Individuals", href: "#individuals" },
  { label: "For Companies", href: "#companies" },
];

const footerLinks = [
  { label: "Features", href: "#features" },
  { label: "How It Works", href: "#how-it-works" },
  { label: "For Individuals", href: "#individuals" },
  { label: "For Companies", href: "#companies" },
  { label: "Contact", href: "mailto:hello@veriloom.com" },
];

const audienceCards = [
  {
    id: "individuals",
    title: "For Individuals",
    icon: ClipboardCheck,
    points: [
      "Complete real-world tasks",
      "Prove your skills with verifiable work",
      "Build a credible skill profile",
    ],
    cta: "Boost Your Skills",
  },
  {
    id: "companies",
    title: "For Companies",
    icon: Briefcase,
    points: [
      "Assign tasks to candidates",
      "Evaluate based on real performance",
      "Reduce hiring bias and risk",
    ],
    cta: "Hire Top Talent",
  },
];

const whoItServes = [
  {
    title: "Students",
    description: "Show what you can do beyond resumes and grades.",
    icon: GraduationCap,
  },
  {
    title: "Self-Taught Learners",
    description: "Get recognized for real-world skills you built yourself.",
    icon: Sparkles,
  },
  {
    title: "Freelancers",
    description: "Showcase verified work and stand out to clients and employers.",
    icon: UserRound,
  },
  {
    title: "Companies",
    description: "Find qualified candidates through evidence-based evaluation.",
    icon: Building2,
  },
];

const features = [
  {
    title: "Real-World Tasks",
    description:
      "Candidates complete structured tasks that reflect actual job scenarios.",
    icon: LayoutDashboard,
  },
  {
    title: "Verified Skill Profiles",
    description:
      "Profiles show completed tasks, performance, iterations, and verified badges.",
    icon: BadgeCheck,
  },
  {
    title: "Fair Candidate Comparison",
    description:
      "Companies compare candidates using the same practical criteria.",
    icon: BarChart3,
  },
  {
    title: "Faster Hiring Decisions",
    description:
      "Reduce time spent filtering resumes and reviewing random portfolios.",
    icon: ChevronRight,
  },
];

const steps = [
  {
    step: "01",
    title: "Choose a Skill Track",
    description:
      "Pick a path like backend development, frontend development, or data analysis.",
  },
  {
    step: "02",
    title: "Complete Practical Tasks",
    description:
      "Solve realistic, constrained challenges that test actual understanding.",
  },
  {
    step: "03",
    title: "Submit Proof of Work",
    description:
      "Upload code, screenshots, output, and explanations behind your decisions.",
  },
  {
    step: "04",
    title: "Get Evaluated Fairly",
    description:
      "Your work is reviewed using predefined criteria and reflected in your skill profile.",
  },
];

function PillButton({
  children,
  primary = false,
  href,
}: {
  children: React.ReactNode;
  primary?: boolean;
  /** When set, renders a Next.js `Link` with the same pill styles (e.g. Sign Up → register). */
  href?: string;
}) {
  const className = [
    "inline-flex items-center justify-center gap-2 rounded-full px-6 py-3.5 text-sm font-semibold transition-all duration-200",
    primary
      ? "bg-[#7AC943] text-white shadow-[0_10px_20px_rgba(122,201,67,0.25)] hover:-translate-y-0.5 hover:bg-[#5FA52E]"
      : "border border-black/10 bg-white/80 text-[#1A1A1A] backdrop-blur hover:bg-white",
  ].join(" ");

  if (href) {
    return (
      <Link href={href} className={className}>
        {children}
      </Link>
    );
  }

  return <button type="button" className={className}>{children}</button>;
}

function Badge({ children }: { children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center rounded-full border border-[#DDE8B5] bg-[#F6FDE7] px-3 py-1 text-xs font-medium text-[#426922]">
      {children}
    </span>
  );
}

function FloatingCard({
  className,
  children,
}: {
  className: string;
  children: React.ReactNode;
}) {
  return (
    <div
      className={`absolute rounded-2xl border border-white/70 bg-white/90 p-3 shadow-[0_20px_40px_rgba(0,0,0,0.08)] backdrop-blur-md ${className}`}
    >
      {children}
    </div>
  );
}

function DashboardMockup() {
  return (
    <div className="relative mx-auto mt-14 w-full max-w-5xl px-2 sm:px-6">
      <div className="absolute left-8 top-16 hidden h-48 w-48 rounded-full bg-white/25 blur-3xl lg:block" />
      <div className="absolute right-10 top-10 hidden h-52 w-52 rounded-full bg-[#DFFF9A]/50 blur-3xl lg:block" />

      <FloatingCard className="left-0 top-16 hidden w-52 lg:block">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#ECF8D0] text-[#6AA936]">
            <ClipboardCheck className="h-5 w-5" />
          </div>
          <div>
            <p className="text-xs text-[#6B7280]">Tasks completed</p>
            <p className="text-lg font-bold text-[#1A1A1A]">12 / 12</p>
          </div>
        </div>
      </FloatingCard>

      <FloatingCard className="right-0 top-12 hidden w-56 lg:block">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#F3FDE3] text-[#6CAA32]">
            <BarChart3 className="h-5 w-5" />
          </div>
          <div>
            <p className="text-xs text-[#6B7280]">Performance score</p>
            <p className="text-lg font-bold text-[#1A1A1A]">94%</p>
          </div>
        </div>
        <div className="mt-3 flex items-end gap-2">
          {[35, 54, 42, 70, 82, 62].map((h, i) => (
            <div
              key={i}
              className="w-4 rounded-full bg-[#BDE973]"
              style={{ height: `${h}px` }}
            />
          ))}
        </div>
      </FloatingCard>

      <FloatingCard className="bottom-12 left-8 hidden w-52 lg:block">
        <div className="flex items-center gap-2 text-sm font-medium text-[#1A1A1A]">
          <GraduationCap className="h-4 w-4 text-[#7AC943]" />
          Verified learning path
        </div>
        <div className="mt-3 space-y-2">
          {['Frontend', 'React', 'Node.js'].map((item) => (
            <div key={item} className="flex items-center gap-2 text-xs text-[#4B5563]">
              <CheckCircle2 className="h-3.5 w-3.5 text-[#7AC943]" />
              {item}
            </div>
          ))}
        </div>
      </FloatingCard>

      <FloatingCard className="bottom-6 right-8 hidden w-56 lg:block">
        <div className="flex items-center justify-between">
          <span className="text-sm font-semibold text-[#1A1A1A]">Reviewed by recruiter</span>
          <Search className="h-4 w-4 text-[#7AC943]" />
        </div>
        <div className="mt-3 flex items-center gap-2 text-xs text-[#4B5563]">
          <CheckCircle2 className="h-3.5 w-3.5 text-[#7AC943]" />
          Practical assessment verified
        </div>
      </FloatingCard>

      <div className="relative overflow-hidden rounded-[32px] border border-white/60 bg-white/55 px-4 py-4 shadow-[0_20px_40px_rgba(0,0,0,0.08)] backdrop-blur-xl sm:px-8 sm:py-8">
        <div className="absolute inset-x-0 top-0 h-20 bg-gradient-to-b from-white/80 to-transparent" />

        <div className="grid items-center gap-6 lg:grid-cols-[1fr_420px_1fr]">
          <div className="hidden lg:flex lg:justify-center">
            <div className="relative flex h-[360px] w-[280px] items-end justify-center rounded-[28px] border border-white/80 bg-gradient-to-b from-[#F5FFD8] to-white px-6 pt-8 shadow-inner">
              <div className="absolute left-8 top-8 rounded-full bg-white px-3 py-1 text-xs font-semibold text-[#5B7E2F] shadow-sm">
                Learner
              </div>
              <div className="absolute right-8 top-16 rounded-full bg-[#F0F9D8] p-3 text-[#7AC943] shadow-sm">
                <Code2 className="h-5 w-5" />
              </div>
              <div className="absolute left-7 top-28 rounded-full bg-[#ffffff] p-3 text-[#7AC943] shadow-sm">
                <GraduationCap className="h-5 w-5" />
              </div>
              <div className="w-full max-w-[200px] rounded-[24px] bg-[#DDF4A5] p-5 shadow-[0_16px_30px_rgba(122,201,67,0.18)]">
                <div className="flex h-40 items-center justify-center rounded-[20px] bg-[#F8FFE9]">
                  <div className="space-y-4 text-center">
                    <div className="mx-auto h-20 w-20 rounded-full bg-[#CAE98A]" />
                    <div className="space-y-2">
                      <div className="mx-auto h-3 w-24 rounded-full bg-[#C0E277]" />
                      <div className="mx-auto h-3 w-16 rounded-full bg-[#D4EE9F]" />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="relative mx-auto w-full max-w-[420px] rounded-[30px] border border-white/70 bg-white/85 p-5 shadow-[0_30px_60px_rgba(0,0,0,0.10)] backdrop-blur-lg sm:p-6">
            <div className="mb-5 flex items-start justify-between gap-4">
              <div>
                <div className="mb-2 inline-flex rounded-full bg-[#ECF8D0] px-3 py-1 text-xs font-semibold text-[#618D2A]">
                  Verified Profile
                </div>
                <h3 className="text-2xl font-bold tracking-tight text-[#1A1A1A]">
                  Full-Stack Developer
                </h3>
                <p className="mt-1 text-sm text-[#6B7280]">
                  Task-based verification with practical proof of work.
                </p>
              </div>
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#7AC943] text-white shadow-[0_10px_20px_rgba(122,201,67,0.25)]">
                <ShieldCheck className="h-6 w-6" />
              </div>
            </div>

            <div className="rounded-[24px] border border-[#ECF0DF] bg-[#FBFEF4] p-4">
              <div className="mb-3 flex items-center justify-between text-sm">
                <span className="font-medium text-[#1A1A1A]">Verified Skills</span>
                <span className="font-semibold text-[#6DAF30]">5 Skills</span>
              </div>
              <div className="flex flex-wrap gap-2">
                {["HTML", "CSS", "JavaScript", "React", "Node.js"].map((skill) => (
                  <Badge key={skill}>{skill}</Badge>
                ))}
              </div>
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              {[
                { label: "Verified", icon: CheckCircle2 },
                { label: "Task-Based", icon: ClipboardCheck },
                { label: "Practical", icon: Sparkles },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.label}
                    className="rounded-[22px] border border-[#EEF2E4] bg-white p-4 text-center shadow-sm"
                  >
                    <div className="mx-auto mb-2 flex h-10 w-10 items-center justify-center rounded-2xl bg-[#F2FADB] text-[#78BB39]">
                      <Icon className="h-5 w-5" />
                    </div>
                    <p className="text-sm font-semibold text-[#1A1A1A]">{item.label}</p>
                  </div>
                );
              })}
            </div>

            <div className="mt-4 rounded-[24px] bg-[#1A1A1A] p-4 text-white">
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-white/80">Assessment Progress</p>
                <p className="text-sm font-bold">94%</p>
              </div>
              <div className="mt-3 h-3 w-full overflow-hidden rounded-full bg-white/10">
                <div className="h-full w-[94%] rounded-full bg-[#A3E635]" />
              </div>
            </div>
          </div>

          <div className="hidden lg:flex lg:justify-center">
            <div className="relative flex h-[360px] w-[280px] items-end justify-center rounded-[28px] border border-white/80 bg-gradient-to-b from-white to-[#F5FFD8] px-6 pt-8 shadow-inner">
              <div className="absolute right-8 top-8 rounded-full bg-white px-3 py-1 text-xs font-semibold text-[#5B7E2F] shadow-sm">
                Recruiter
              </div>
              <div className="absolute left-8 top-14 rounded-full bg-[#F0F9D8] p-3 text-[#7AC943] shadow-sm">
                <Search className="h-5 w-5" />
              </div>
              <div className="absolute right-10 top-28 rounded-full bg-white p-3 text-[#7AC943] shadow-sm">
                <CheckCircle2 className="h-5 w-5" />
              </div>
              <div className="w-full max-w-[200px] rounded-[24px] bg-[#EAF8C9] p-5 shadow-[0_16px_30px_rgba(122,201,67,0.18)]">
                <div className="flex h-40 items-center justify-center rounded-[20px] bg-white">
                  <div className="space-y-4 text-center">
                    <div className="mx-auto h-20 w-20 rounded-full bg-[#D6EEA0]" />
                    <div className="space-y-2">
                      <div className="mx-auto h-3 w-24 rounded-full bg-[#C8E587]" />
                      <div className="mx-auto h-3 w-16 rounded-full bg-[#E4F5BF]" />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function SectionHeader({
  title,
  subtitle,
}: {
  title: string;
  subtitle?: string;
}) {
  return (
    <div className="mx-auto max-w-3xl text-center">
      <h2 className="text-3xl font-bold tracking-tight text-[#1A1A1A] sm:text-4xl">
        {title}
      </h2>
      {subtitle ? (
        <p className="mt-4 text-base leading-7 text-[#4B5563] sm:text-lg">{subtitle}</p>
      ) : null}
    </div>
  );
}

export default function VeriLoomLandingPage() {
  return (
    <div className="min-h-screen bg-[#F8FCEF] text-[#1A1A1A] antialiased">
      <div className="relative overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,_#E8F9B9_0%,_#C7F36B_42%,_#EEF9C9_78%,_#F8FCEF_100%)]" />
        <div className="absolute inset-0 backdrop-blur-[2px]" />
        <div className="absolute left-1/2 top-0 h-[520px] w-[900px] -translate-x-1/2 rounded-full bg-white/20 blur-3xl" />

        <div className="relative mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8">
          <header className="flex items-center justify-between py-6">
            <Link href="/" className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#1A1A1A] text-[#C7F36B] shadow-lg">
                <ShieldCheck className="h-6 w-6" />
              </div>
              <span className="text-xl font-extrabold tracking-tight text-[#1A1A1A]">
                VeriLoom
              </span>
            </Link>

            <nav className="hidden items-center gap-8 md:flex">
              {navLinks.map((link) => (
                <a
                  key={link.label}
                  href={link.href}
                  className="text-sm font-medium text-[#26311E] transition hover:text-black"
                >
                  {link.label}
                </a>
              ))}
            </nav>

            <div className="hidden items-center gap-3 md:flex">
              <PillButton primary href={ROUTES.register}>
                Sign Up
              </PillButton>
              <Link
                href={ROUTES.login}
                className="inline-flex items-center justify-center gap-2 rounded-full px-6 py-3.5 text-sm font-semibold transition-all duration-200 border border-black/10 bg-white/80 text-[#1A1A1A] backdrop-blur hover:bg-white"
              >
                Login
              </Link>
            </div>

            <button className="inline-flex h-11 w-11 items-center justify-center rounded-2xl border border-white/60 bg-white/70 md:hidden">
              <Menu className="h-5 w-5" />
            </button>
          </header>

          <section className="pb-24 pt-8 sm:pb-28 sm:pt-10">
            <div className="mx-auto max-w-4xl text-center">
              <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-white/60 bg-white/70 px-4 py-2 text-sm font-medium text-[#4A5D2D] shadow-sm backdrop-blur">
                <CheckCircle2 className="h-4 w-4 text-[#7AC943]" />
                Prove your skills with real work
              </div>
              <h1 className="text-4xl font-bold leading-tight tracking-tight text-[#1A1A1A] sm:text-6xl sm:leading-[1.05]">
                Prove Your Skills, Get Hired Fairly
              </h1>
              <p className="mx-auto mt-6 max-w-3xl text-base leading-8 text-[#4B5563] sm:text-xl">
                VeriLoom helps students, self-taught learners, freelancers, and companies connect through real task-based skill verification.
              </p>
              <div className="mt-8 flex flex-col items-center justify-center gap-4 sm:flex-row">
                <PillButton primary href={ROUTES.register}>
                  Get Started <ArrowRight className="h-4 w-4" />
                </PillButton>
                <PillButton>
                  Watch Demo <ChevronRight className="h-4 w-4" />
                </PillButton>
              </div>
            </div>

            <DashboardMockup />
          </section>
        </div>
      </div>

      <main className="mx-auto max-w-[1280px] px-4 pb-24 sm:px-6 lg:px-8">
        <section id="audience-overview" className="-mt-4 grid gap-6 md:grid-cols-2">
          {audienceCards.map((card) => {
            const Icon = card.icon;
            return (
              <div
                key={card.title}
                id={card.id}
                className="rounded-[24px] border border-[#E5E7EB] bg-white p-8 shadow-[0_20px_40px_rgba(0,0,0,0.08)]"
              >
                <div className="mb-6 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#F2FADB] text-[#7AC943]">
                  <Icon className="h-7 w-7" />
                </div>
                <h3 className="text-2xl font-bold text-[#1A1A1A]">{card.title}</h3>
                <div className="mt-6 space-y-4">
                  {card.points.map((point) => (
                    <div key={point} className="flex items-start gap-3">
                      <div className="mt-0.5 flex h-6 w-6 items-center justify-center rounded-full bg-[#ECF8D0] text-[#70B734]">
                        <Check className="h-4 w-4" />
                      </div>
                      <p className="text-[15px] leading-7 text-[#4B5563]">{point}</p>
                    </div>
                  ))}
                </div>
                <button className="mt-8 inline-flex items-center gap-2 text-sm font-semibold text-[#5FA52E] transition hover:gap-3">
                  {card.cta}
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            );
          })}
        </section>

        <section id="who-it-serves" className="pt-24 sm:pt-28">
          <SectionHeader
            title="Who VeriLoom Serves"
            subtitle="Built for modern talent and practical hiring."
          />
          <div className="mt-12 grid gap-6 sm:grid-cols-2 xl:grid-cols-4">
            {whoItServes.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="rounded-[24px] border border-[#E5E7EB] bg-white p-7 shadow-[0_20px_40px_rgba(0,0,0,0.08)] transition hover:-translate-y-1"
                >
                  <div className="mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#F4FBDF] text-[#7AC943]">
                    <Icon className="h-7 w-7" />
                  </div>
                  <h3 className="text-xl font-bold text-[#1A1A1A]">{item.title}</h3>
                  <p className="mt-3 text-[15px] leading-7 text-[#4B5563]">{item.description}</p>
                </div>
              );
            })}
          </div>
        </section>

        <section id="features" className="pt-24 sm:pt-28">
          <SectionHeader title="Why VeriLoom Works" />
          <div className="mt-12 grid gap-6 md:grid-cols-2 xl:grid-cols-4">
            {features.map((feature) => {
              const Icon = feature.icon;
              return (
                <div
                  key={feature.title}
                  className="rounded-[24px] border border-[#E5E7EB] bg-white p-7 shadow-[0_20px_40px_rgba(0,0,0,0.08)]"
                >
                  <div className="mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#F3FADE] text-[#7AC943]">
                    <Icon className="h-7 w-7" />
                  </div>
                  <h3 className="text-xl font-bold text-[#1A1A1A]">{feature.title}</h3>
                  <p className="mt-3 text-[15px] leading-7 text-[#4B5563]">{feature.description}</p>
                </div>
              );
            })}
          </div>
        </section>

        <section id="how-it-works" className="pt-24 sm:pt-28">
          <SectionHeader title="How It Works" />
          <div className="mt-12 grid gap-6 lg:grid-cols-4">
            {steps.map((step) => (
              <div
                key={step.step}
                className="rounded-[24px] border border-[#E5E7EB] bg-white p-7 shadow-[0_20px_40px_rgba(0,0,0,0.08)]"
              >
                <div className="mb-5 text-sm font-bold tracking-[0.2em] text-[#7AC943]">
                  {step.step}
                </div>
                <h3 className="text-xl font-bold text-[#1A1A1A]">{step.title}</h3>
                <p className="mt-3 text-[15px] leading-7 text-[#4B5563]">{step.description}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="pt-24 sm:pt-28">
          <div className="relative overflow-hidden rounded-[32px] border border-[#DCE6BB] bg-[radial-gradient(circle_at_top,_#F4FBDD_0%,_#E8F9B9_45%,_#D9F18F_100%)] px-6 py-12 shadow-[0_20px_40px_rgba(0,0,0,0.08)] sm:px-10 lg:px-14 lg:py-16">
            <div className="absolute right-0 top-0 h-56 w-56 rounded-full bg-white/30 blur-3xl" />
            <div className="relative mx-auto max-w-4xl text-center">
              <div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-[20px] bg-white/80 text-[#7AC943] shadow-lg">
                <Users className="h-8 w-8" />
              </div>
              <h2 className="text-3xl font-bold tracking-tight text-[#1A1A1A] sm:text-5xl">
                Stop Hiring Based on Claims. Start Hiring Based on Proof.
              </h2>
              <p className="mx-auto mt-5 max-w-2xl text-base leading-8 text-[#3E4A2E] sm:text-lg">
                Join VeriLoom to showcase real ability or discover talent with confidence.
              </p>
              <div className="mt-8 flex flex-col items-center justify-center gap-4 sm:flex-row">
                <PillButton primary>Start as an Individual</PillButton>
                <PillButton>Start as a Company</PillButton>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-black/5 bg-white/70">
        <div className="mx-auto flex max-w-[1280px] flex-col gap-6 px-4 py-8 sm:px-6 lg:flex-row lg:items-center lg:justify-between lg:px-8">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#1A1A1A] text-[#C7F36B]">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <p className="font-bold text-[#1A1A1A]">VeriLoom</p>
              <p className="text-sm text-[#6B7280]">© 2026 VeriLoom. All rights reserved.</p>
            </div>
          </div>

          <div className="flex flex-wrap gap-5 text-sm text-[#4B5563]">
            {footerLinks.map((link) => (
              <a key={link.label} href={link.href} className="transition hover:text-black">
                {link.label}
              </a>
            ))}
          </div>
        </div>
      </footer>
    </div>
  );
}