import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  FileAudio,
  Kanban,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react';
import { Logo } from '../components/common/Logo';
import { useAuth } from '../context/AuthContext';

export default function LandingPage() {
  const { isAuthenticated } = useAuth();

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Navigation */}
      <header className="sticky top-0 z-30 bg-white/90 backdrop-blur border-b border-slate-200">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <Link to="/">
            <Logo size="md" />
          </Link>
          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
            <a href="#how-it-works" className="hover:text-slate-900 transition-colors">
              How it works
            </a>
            <a href="#features" className="hover:text-slate-900 transition-colors">
              Features
            </a>
            <a href="#benefits" className="hover:text-slate-900 transition-colors">
              Benefits
            </a>
          </nav>
          <div className="flex items-center gap-3">
            {isAuthenticated ? (
              <Link
                to="/dashboard"
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-600 text-white text-sm font-medium hover:bg-emerald-700 transition-colors"
              >
                Open Dashboard
                <ArrowRight className="w-4 h-4" />
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="px-3.5 py-2 text-sm font-medium text-slate-700 hover:text-slate-900"
                >
                  Log in
                </Link>
                <Link
                  to="/signup"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 text-white text-sm font-medium hover:bg-emerald-700 transition-colors shadow-xs"
                >
                  Get Started
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="pt-16 pb-12 px-4 sm:px-6">
        <div className="max-w-4xl mx-auto text-center">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-medium mb-6">
            <Sparkles className="w-3.5 h-3.5" />
            AI Meeting Intelligence & Action Management
          </div>
          <h1 className="text-4xl sm:text-5xl font-bold tracking-tight text-slate-900 leading-[1.15]">
            Turn conversations into completed work.
          </h1>
          <p className="mt-5 text-base sm:text-lg text-slate-600 max-w-2xl mx-auto leading-relaxed">
            MeetFlow transcribes your team recordings, extracts summaries, decisions, and action
            items with transcript evidence, and lets your team confirm and track every commitment
            to completion.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Link
              to={isAuthenticated ? '/dashboard' : '/signup'}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 transition-colors shadow-sm"
            >
              Get Started Free
              <ArrowRight className="w-4 h-4" />
            </Link>
            <a
              href="#how-it-works"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-white border border-slate-200 text-slate-700 text-sm font-semibold hover:bg-slate-50 transition-colors"
            >
              See How It Works
            </a>
          </div>
        </div>

        {/* Product Dashboard Preview */}
        <div className="max-w-5xl mx-auto mt-14">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-lg overflow-hidden">
            <div className="h-10 bg-slate-100/80 border-b border-slate-200 px-4 flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-slate-300" />
                <span className="w-2.5 h-2.5 rounded-full bg-slate-300" />
                <span className="w-2.5 h-2.5 rounded-full bg-slate-300" />
              </div>
              <span className="text-xs font-medium text-slate-500">
                MeetFlow Workspace — Q4 Launch Planning
              </span>
              <span className="text-[11px] font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                AI Processed
              </span>
            </div>
            <div className="p-6 grid md:grid-cols-3 gap-5">
              <div className="md:col-span-2 space-y-4">
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                    Executive Summary
                  </div>
                  <p className="mt-1.5 text-sm text-slate-700 leading-relaxed">
                    The product and engineering team aligned on the beta rollout schedule, finalized
                    the onboarding flow scope, and assigned launch readiness tasks with concrete
                    deadlines.
                  </p>
                </div>
                <div className="p-4 rounded-xl bg-white border border-slate-200">
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                      Human Review Queue
                    </span>
                    <span className="text-xs text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200 font-medium">
                      Awaiting Confirmation
                    </span>
                  </div>
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between p-2.5 rounded-lg border border-slate-200 bg-slate-50/50">
                      <div>
                        <div className="text-sm font-medium text-slate-900">
                          Finalize onboarding checklist & QA sign-off
                        </div>
                        <div className="text-xs text-slate-500 mt-0.5">
                          Evidence: &ldquo;Let&apos;s ship the onboarding checklist before Friday.&rdquo;
                        </div>
                      </div>
                      <span className="text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-md shrink-0">
                        Confirm Task
                      </span>
                    </div>
                  </div>
                </div>
              </div>
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex flex-col justify-between">
                <div>
                  <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                    Confirmed Task Pipeline
                  </div>
                  <div className="mt-3 space-y-2.5">
                    <div className="p-2.5 rounded-lg bg-white border border-slate-200">
                      <div className="text-xs font-medium text-slate-900">
                        Publish API docs
                      </div>
                      <div className="mt-1 flex items-center justify-between text-[11px] text-slate-500">
                        <span>In Progress</span>
                        <span className="text-rose-600 font-medium">High</span>
                      </div>
                    </div>
                    <div className="p-2.5 rounded-lg bg-white border border-slate-200">
                      <div className="text-xs font-medium text-slate-900">
                        Verify staging webhook
                      </div>
                      <div className="mt-1 flex items-center justify-between text-[11px] text-slate-500">
                        <span>Completed</span>
                        <span className="text-emerald-600 font-medium">Done</span>
                      </div>
                    </div>
                  </div>
                </div>
                <div className="mt-4 pt-3 border-t border-slate-200 text-xs text-slate-500">
                  Every task links directly back to source transcript evidence.
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="py-16 px-4 sm:px-6 bg-white border-y border-slate-200">
        <div className="max-w-6xl mx-auto">
          <div className="text-center max-w-2xl mx-auto">
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900">How MeetFlow works</h2>
            <p className="mt-2 text-slate-600">
              A reliable four-step pipeline from raw meeting audio to tracked team execution.
            </p>
          </div>
          <div className="mt-10 grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {[
              {
                step: '01',
                icon: FileAudio,
                title: 'Upload Recording',
                desc: 'Upload MP3, WAV, M4A, or WEBM recordings securely to your workspace.',
              },
              {
                step: '02',
                icon: Sparkles,
                title: 'Transcribe & Analyze',
                desc: 'Groq Whisper transcribes speech while Gemini extracts summaries, decisions, and action items.',
              },
              {
                step: '03',
                icon: ClipboardCheck,
                title: 'Review & Confirm',
                desc: 'Inspect transcript evidence, match suggested assignees to real team members, and confirm tasks.',
              },
              {
                step: '04',
                icon: Kanban,
                title: 'Track to Done',
                desc: 'Manage confirmed work in Kanban or list views with deadline and overdue visibility.',
              },
            ].map((item) => (
              <div
                key={item.step}
                className="p-5 rounded-xl border border-slate-200 bg-slate-50/50"
              >
                <div className="flex items-center justify-between mb-4">
                  <div className="w-9 h-9 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center justify-center">
                    <item.icon className="w-4 h-4" />
                  </div>
                  <span className="text-xs font-semibold text-slate-400">{item.step}</span>
                </div>
                <h3 className="text-base font-semibold text-slate-900">{item.title}</h3>
                <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="py-16 px-4 sm:px-6">
        <div className="max-w-6xl mx-auto">
          <div className="text-center max-w-2xl mx-auto">
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900">
              Built for accountable execution
            </h2>
            <p className="mt-2 text-slate-600">
              AI speed paired with human review so nothing slips through the cracks.
            </p>
          </div>
          <div className="mt-10 grid md:grid-cols-3 gap-5">
            {[
              {
                icon: ShieldCheck,
                title: 'Human-in-the-Loop Review',
                desc: 'AI suggestions never clutter your task board automatically. Confirm, edit, reassign, or reject every extracted item.',
              },
              {
                icon: CheckCircle2,
                title: 'Transcript Evidence Links',
                desc: 'Every extracted decision and task cites the exact conversation excerpt so owners always have context.',
              },
              {
                icon: Users,
                title: 'Isolated Team Workspaces',
                desc: 'Invite registered teammates by email with role-based permissions for workspace owners and members.',
              },
              {
                icon: Clock,
                title: 'Deadline & Overdue Tracking',
                desc: 'Automatically surface upcoming deadlines and overdue tasks calculated accurately on the backend.',
              },
              {
                icon: FileAudio,
                title: 'Editable Transcripts & Retry',
                desc: 'Refine transcripts manually and regenerate AI insights while preserving already confirmed tasks.',
              },
              {
                icon: Kanban,
                title: 'Kanban & List Task Views',
                desc: 'Filter by status, priority, assignee, or deadline and move tasks across To Do, In Progress, and Completed.',
              },
            ].map((f) => (
              <div key={f.title} className="p-5 rounded-xl bg-white border border-slate-200">
                <div className="w-9 h-9 rounded-lg bg-slate-100 text-slate-700 flex items-center justify-center mb-3.5">
                  <f.icon className="w-4 h-4" />
                </div>
                <h3 className="text-base font-semibold text-slate-900">{f.title}</h3>
                <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Benefits */}
      <section id="benefits" className="py-16 px-4 sm:px-6 bg-white border-t border-slate-200">
        <div className="max-w-5xl mx-auto grid md:grid-cols-2 gap-10 items-center">
          <div>
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900">
              Stop re-listening to hour-long recordings.
            </h2>
            <p className="mt-3 text-slate-600 leading-relaxed">
              Most meeting tools stop at a wall of text. MeetFlow bridges the gap between
              discussion and delivery with structured decisions, verified ownership, and live
              workspace analytics.
            </p>
            <ul className="mt-6 space-y-3 text-sm text-slate-700">
              {[
                'Zero fabricated deadlines or invented assignees',
                'Role-based workspace authorization on every API call',
                'Interactive dashboard with real-time status and priority charts',
              ].map((point) => (
                <li key={point} className="flex items-center gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>{point}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="p-6 rounded-2xl bg-slate-50 border border-slate-200">
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Ready in under a minute
            </div>
            <h3 className="mt-2 text-xl font-bold text-slate-900">
              Start turning meetings into trackable tasks today.
            </h3>
            <p className="mt-2 text-sm text-slate-600">
              Create your workspace, invite your team, and process your first meeting recording or
              try our built-in sample meeting walkthrough.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link
                to={isAuthenticated ? '/dashboard' : '/signup'}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 transition-colors"
              >
                Create Workspace
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to="/login"
                className="inline-flex items-center px-5 py-2.5 rounded-lg bg-white border border-slate-200 text-slate-700 text-sm font-semibold hover:bg-slate-50"
              >
                Sign In
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-8 px-4 sm:px-6 border-t border-slate-200 bg-slate-50">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
          <Logo size="sm" />
          <p className="text-xs text-slate-500">
            MeetFlow — AI-Powered Meeting Intelligence & Action Management
          </p>
        </div>
      </footer>
    </div>
  );
}
