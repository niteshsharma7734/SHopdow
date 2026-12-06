import React, { useEffect, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { useStore } from '../context/StoreContext';
import { formatShortDate } from '../lib/format';
import type { BlogPostItem } from '../types/store';
import { SafeImage } from '../components/SafeImage';

export function BlogListPage() {
  const { navigate } = useStore();
  const [blogs, setBlogs] = useState<BlogPostItem[]>([]);

  useEffect(() => {
    apiRequest<{ blogs: BlogPostItem[] }>('/api/storefront/blogs')
      .then((res) => setBlogs(res.blogs))
      .catch(() => {});
  }, []);

  return (
    <div className="mx-auto max-w-[1320px] px-4 sm:px-6 py-14">
      <div className="pb-8 border-b border-[#171717]/10">
        <p className="text-xs tracking-[0.18em] text-[#B58B52] uppercase">Editorial Journal</p>
        <h1 className="mt-1.5 font-serif text-4xl text-[#171717]">Notes from the Atelier</h1>
      </div>

      <div className="mt-10 grid grid-cols-1 md:grid-cols-3 gap-10">
        {blogs.map((post) => (
          <article
            key={post.id}
            onClick={() => navigate(`/blog/${post.slug}`)}
            className="group cursor-pointer flex flex-col"
          >
            <div className="aspect-[4/3] overflow-hidden bg-[#F5F1EA]">
              <SafeImage
                src={post.coverImageUrl}
                alt={post.title}
                className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
              />
            </div>
            <p className="mt-4 text-xs text-[#252525]/55">
              {post.category} · {formatShortDate(post.publishedAt)} · {post.readTimeMinutes} min read
            </p>
            <h2 className="mt-2 font-serif text-2xl text-[#171717] group-hover:text-[#B58B52] transition-colors">
              {post.title}
            </h2>
            <p className="mt-2 text-sm text-[#252525]/70 line-clamp-3">{post.excerpt}</p>
          </article>
        ))}
      </div>
    </div>
  );
}

export function BlogDetailPage({ slug }: { slug: string }) {
  const { navigate } = useStore();
  const [post, setPost] = useState<BlogPostItem | null>(null);

  useEffect(() => {
    apiRequest<{ blog: BlogPostItem }>(`/api/storefront/blogs/${encodeURIComponent(slug)}`)
      .then((res) => {
        setPost(res.blog);
        document.title = `${res.blog.title} – Maison Aurelia Journal`;
      })
      .catch(() => setPost(null));
  }, [slug]);

  if (!post) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-20 text-center">
        <p className="font-serif text-2xl text-[#171717]">Loading essay...</p>
      </div>
    );
  }

  return (
    <article className="mx-auto max-w-3xl px-4 sm:px-6 py-14">
      <button
        type="button"
        onClick={() => navigate('/blog')}
        className="text-xs text-[#252525]/60 hover:text-[#171717] mb-6 cursor-pointer"
      >
        ← Back to Editorial Journal
      </button>
      <p className="text-xs tracking-[0.16em] text-[#B58B52] uppercase">
        {post.category} · {post.readTimeMinutes} min read
      </p>
      <h1 className="mt-2 font-serif text-3xl sm:text-5xl text-[#171717] leading-tight">
        {post.title}
      </h1>
      <p className="mt-4 text-xs text-[#252525]/60">
        By {post.authorName} · Published {formatShortDate(post.publishedAt)}
      </p>

      <div className="mt-8 aspect-[16/9] overflow-hidden bg-[#F5F1EA]">
        <SafeImage src={post.coverImageUrl} alt={post.title} className="h-full w-full object-cover" />
      </div>

      <div className="mt-10 space-y-5 text-base leading-relaxed text-[#252525]/85 whitespace-pre-line">
        {post.content}
      </div>
    </article>
  );
}

export function AboutPage() {
  const { navigate } = useStore();
  return (
    <div className="mx-auto max-w-[1320px] px-4 sm:px-6 py-16 space-y-16">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
        <div>
          <p className="text-xs tracking-[0.18em] text-[#B58B52] uppercase">Our Philosophy</p>
          <h1 className="mt-2 font-serif text-4xl sm:text-5xl text-[#171717]">
            Crafted for Generational Permanence
          </h1>
          <p className="mt-6 text-base leading-relaxed text-[#252525]/80">
            Founded between Geneva and Florence, Maison Aurelia brings together independent
            watchmakers, Grasse perfumers, Tuscan saddlers, and Nordic lighting sculptors under
            one disciplined aesthetic ethos: natural materials, honest construction, and quiet
            longevity.
          </p>
          <p className="mt-4 text-base leading-relaxed text-[#252525]/75">
            Every edition is produced in numbered runs, inspected individually prior to dispatch,
            and backed by our international atelier warranty.
          </p>
          <button
            type="button"
            onClick={() => navigate('/shop')}
            className="mt-8 bg-[#171717] px-7 py-3.5 text-xs font-semibold tracking-wider text-white uppercase hover:bg-[#B58B52] transition-colors cursor-pointer"
          >
            Explore the Collection
          </button>
        </div>
        <div className="aspect-[4/3] bg-[#F5F1EA] overflow-hidden">
          <SafeImage
            src="/src/assets/images/hero_atelier_collection_1796547952392.jpg"
            alt="Maison Aurelia Atelier"
            className="h-full w-full object-cover"
          />
        </div>
      </div>
    </div>
  );
}

export function ContactPage() {
  const { notify } = useStore();
  const [form, setForm] = useState({ name: '', email: '', subject: '', message: '' });
  const [sending, setSending] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSending(true);
      const res = await apiRequest<{ message: string }>('/api/storefront/contact', {
        method: 'POST',
        body: JSON.stringify(form),
      });
      notify(res.message);
      setForm({ name: '', email: '', subject: '', message: '' });
    } catch (error: unknown) {
      notify(error instanceof Error ? error.message : 'Unable to send inquiry.', 'error');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl px-4 sm:px-6 py-16">
      <div className="grid grid-cols-1 md:grid-cols-12 gap-12">
        <div className="md:col-span-5 space-y-4">
          <p className="text-xs tracking-[0.18em] text-[#B58B52] uppercase">Client Concierge</p>
          <h1 className="font-serif text-4xl text-[#171717]">Contact Us</h1>
          <p className="text-sm leading-relaxed text-[#252525]/75">
            Our Geneva client advisors assist with sizing, private appointments, international
            customs documentation, and after-sales care.
          </p>
          <div className="pt-4 text-xs text-[#252525]/70 space-y-1.5">
            <p className="font-semibold text-[#171717]">Maison Aurelia SA</p>
            <p>Rue du Rhone 42, 1204 Geneva</p>
            <p>concierge@maisonaurelia.com</p>
            <p>+41 22 518 0940 · Mon–Sat 09:00–19:00 CET</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="md:col-span-7 bg-[#F5F1EA]/60 p-7 space-y-4">
          <input
            required
            placeholder="Your Full Name"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            className="w-full border border-[#171717]/15 bg-white px-3.5 py-2.5 text-sm"
          />
          <input
            type="email"
            required
            placeholder="Email Address"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            className="w-full border border-[#171717]/15 bg-white px-3.5 py-2.5 text-sm"
          />
          <input
            required
            placeholder="Subject"
            value={form.subject}
            onChange={(e) => setForm({ ...form, subject: e.target.value })}
            className="w-full border border-[#171717]/15 bg-white px-3.5 py-2.5 text-sm"
          />
          <textarea
            required
            rows={5}
            placeholder="How may our concierge assist you?"
            value={form.message}
            onChange={(e) => setForm({ ...form, message: e.target.value })}
            className="w-full border border-[#171717]/15 bg-white px-3.5 py-2.5 text-sm"
          />
          <button
            type="submit"
            disabled={sending}
            className="w-full bg-[#171717] py-3.5 text-xs font-semibold tracking-wider text-white uppercase hover:bg-[#B58B52] transition-colors cursor-pointer"
          >
            {sending ? 'Sending...' : 'Send Message'}
          </button>
        </form>
      </div>
    </div>
  );
}

export function FaqPage() {
  const [openIdx, setOpenIdx] = useState<number | null>(0);
  const faqs = [
    {
      q: 'How is international shipping handled and insured?',
      a: 'All orders above $350 receive complimentary DHL Express courier delivery fully insured to your door. Dispatches leave Geneva within 24 business hours with real-time tracking.',
    },
    {
      q: 'Which payment methods are supported?',
      a: 'We accept Razorpay Secure Checkout (cards, UPI, netbanking), online international card settlement with server-side cryptographic signature verification, and Cash on Delivery (COD) in supported regions.',
    },
    {
      q: 'What is your return and refund policy?',
      a: 'Unworn pieces in original presentation coffrets may be returned within 30 days of receipt for a full refund or exchange. Contact concierge@maisonaurelia.com to schedule complimentary courier pickup.',
    },
    {
      q: 'Are Maison Aurelia timepieces covered by warranty?',
      a: 'Yes. Every mechanical timepiece includes a numbered 2-year international Geneva atelier warranty covering movement accuracy and manufacturing craftsmanship.',
    },
  ];

  return (
    <div className="mx-auto max-w-3xl px-4 sm:px-6 py-16">
      <p className="text-xs tracking-[0.18em] text-[#B58B52] uppercase">Client Support</p>
      <h1 className="mt-2 font-serif text-4xl text-[#171717]">Frequently Asked Questions</h1>

      <div className="mt-10 divide-y divide-[#171717]/10 border-y border-[#171717]/10">
        {faqs.map((item, idx) => (
          <div key={idx} className="py-5">
            <button
              type="button"
              onClick={() => setOpenIdx(openIdx === idx ? null : idx)}
              className="flex w-full items-center justify-between text-left text-base font-medium text-[#171717] cursor-pointer"
            >
              <span>{item.q}</span>
              <ChevronDown
                className={`h-4 w-4 shrink-0 transition-transform ${openIdx === idx ? 'rotate-180' : ''}`}
              />
            </button>
            {openIdx === idx && (
              <p className="mt-3 text-sm leading-relaxed text-[#252525]/75">{item.a}</p>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

export function PolicyPage({ type }: { type: 'privacy' | 'terms' | 'returns' }) {
  const content = {
    privacy: {
      kicker: 'Legal',
      title: 'Privacy Policy',
      body: 'Maison Aurelia SA collects only the personal information necessary to process orders, arrange insured international shipping, verify payments securely, and provide client concierge support. Payment credentials are handled exclusively through encrypted payment gateways and never stored on our servers. You may request export or deletion of your account data at any time via concierge@maisonaurelia.com.',
    },
    terms: {
      kicker: 'Legal',
      title: 'Terms & Conditions',
      body: 'All prices are listed in US Dollars and exclude local import duties where applicable unless stated at checkout. Numbered editions are allocated on a first-verified basis. Server-side verification confirms payment capture before final dispatch. All editorial photography, designs, and marks remain the intellectual property of Maison Aurelia SA.',
    },
    returns: {
      kicker: 'Client Assurance',
      title: 'Return & Refund Policy',
      body: 'Pieces may be returned within 30 calendar days of delivery in unused condition with all original seals, dust bags, and authenticity certificates intact. Approved refunds are issued to the original payment method within 5 business days of atelier inspection. Cash on Delivery refunds are remitted via bank transfer or store credit.',
    },
  }[type];

  return (
    <div className="mx-auto max-w-3xl px-4 sm:px-6 py-16">
      <p className="text-xs tracking-[0.18em] text-[#B58B52] uppercase">{content.kicker}</p>
      <h1 className="mt-2 font-serif text-4xl text-[#171717]">{content.title}</h1>
      <p className="mt-8 text-base leading-relaxed text-[#252525]/80">{content.body}</p>
    </div>
  );
}
