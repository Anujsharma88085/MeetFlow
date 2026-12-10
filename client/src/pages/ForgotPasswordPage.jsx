import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { ArrowLeft, MailCheck } from 'lucide-react';
import toast from 'react-hot-toast';
import { api, getErrorMessage } from '../services/api';
import { Logo } from '../components/common/Logo';
import { Button } from '../components/common/Button';

export default function ForgotPasswordPage() {
  const [submitting, setSubmitting] = useState(false);
  const [sentEmail, setSentEmail] = useState('');

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm();

  const onSubmit = async (values) => {
    setSubmitting(true);
    try {
      await api.post(
        '/auth/forgot-password',
        { email: values.email },
        { timeout: 15000 }
      );
      setSentEmail(values.email);
      toast.success('Reset instructions sent if an account exists.');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Unable to send reset email'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center py-12 px-4 sm:px-6">
      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center">
        <Link to="/" className="inline-block">
          <Logo size="lg" />
        </Link>
        <h1 className="mt-5 text-2xl font-bold text-slate-900">Forgot your password?</h1>
        <p className="mt-1.5 text-sm text-slate-600">
          Enter your work email and we&apos;ll send you a link to reset your password.
        </p>
      </div>

      <div className="mt-7 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="bg-white py-7 px-6 sm:px-8 rounded-xl border border-slate-200 shadow-xs">
          {sentEmail ? (
            <div className="text-center space-y-4">
              <div className="w-11 h-11 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto">
                <MailCheck className="w-5 h-5" />
              </div>
              <div className="space-y-1.5">
                <h2 className="text-base font-semibold text-slate-900">Check your inbox</h2>
                <p className="text-sm text-slate-600 leading-relaxed">
                  If an account exists for <span className="font-medium">{sentEmail}</span>, we
                  have sent a password reset link that expires in 15 minutes.
                </p>
              </div>
              <div className="pt-2 flex flex-col gap-2">
                <Button variant="secondary" onClick={() => setSentEmail('')}>
                  Try another email
                </Button>
                <Link
                  to="/login"
                  className="text-sm font-medium text-emerald-600 hover:text-emerald-700 py-1"
                >
                  Back to sign in
                </Link>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              <div>
                <label htmlFor="email" className="block text-sm font-medium text-slate-700 mb-1">
                  Email address
                </label>
                <input
                  id="email"
                  type="email"
                  autoComplete="email"
                  placeholder="you@company.com"
                  className="w-full h-10 px-3 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
                  {...register('email', { required: 'Email is required' })}
                />
                {errors.email && (
                  <p className="mt-1 text-xs text-rose-600">{errors.email.message}</p>
                )}
              </div>

              <Button type="submit" size="lg" loading={submitting} className="w-full">
                Send reset link
              </Button>
            </form>
          )}

          <div className="mt-5 text-center">
            <Link
              to="/login"
              className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to sign in
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
