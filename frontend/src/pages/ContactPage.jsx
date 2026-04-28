import { useState } from 'react';
import { MapPin, Phone, Clock, Mail, MessageSquare, Send, CheckCircle } from 'lucide-react';

const contactInfo = [
    { icon: MapPin, label: 'Address',      value: 'Main Street, Downtown, City — 123456',    color: '#3b82f6' },
    { icon: Phone,  label: 'Phone',        value: '+91 98765 43210',                          color: '#22c55e' },
    { icon: Mail,   label: 'Email',        value: 'info@repairstock.com',                    color: '#f59e0b' },
    { icon: Clock,  label: 'Working Hours', value: 'Mon – Sun: 9:00 AM – 8:00 PM',           color: '#8b5cf6' },
];

const faqs = [
    { q: 'Do I need an appointment?',         a: 'Walk-ins are welcome! But booking ahead guarantees the earliest slot.' },
    { q: 'How long does a repair take?',      a: 'Screen replacements take 1–2 hours. More complex repairs may take 24–48 hours.' },
    { q: 'Do you offer a warranty?',          a: 'Yes — all repairs carry a 2-year warranty on parts and labour.' },
    { q: "What if my phone can't be fixed?", a: "We charge nothing for diagnosis if we're unable to complete the repair." },
];

export default function ContactPage() {
    const [form, setForm] = useState({ name: '', phone: '', email: '', message: '' });
    const [sent, setSent] = useState(false);
    const [openFaq, setOpenFaq] = useState(null);

    const handleSubmit = (e) => {
        e.preventDefault();
        // Placeholder — wire to backend when ready
        setSent(true);
    };

    return (
        <div style={{ background: '#f8fafc' }}>

            {/* Hero */}
            <div style={{ background: 'linear-gradient(135deg, #0f172a 0%, #1e3a8a 100%)', padding: '4rem 1.5rem', textAlign: 'center' }}>
                <p style={{ color: '#93c5fd', fontWeight: 700, fontSize: '0.78rem', letterSpacing: '0.12em', textTransform: 'uppercase', marginBottom: '1rem' }}>
                    Get in Touch
                </p>
                <h1 style={{ color: '#ffffff', fontWeight: 800, fontSize: 'clamp(2rem, 5vw, 3rem)', margin: '0 0 1rem', lineHeight: 1.15 }}>
                    We're Here to Help
                </h1>
                <p style={{ color: 'rgba(255,255,255,0.7)', fontSize: '1.05rem', maxWidth: 480, margin: '0 auto' }}>
                    Have a question, need a quote, or just want to know if we can fix it? Reach out — we'll get back to you fast.
                </p>
            </div>

            {/* Contact info cards */}
            <div style={{ maxWidth: 1000, margin: '0 auto', padding: '3rem 1.5rem 0' }}>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '1.25rem' }}>
                    {contactInfo.map(({ icon: Icon, label, value, color }) => (
                        <div key={label} style={{ background: '#fff', borderRadius: 14, padding: '1.5rem', border: '1px solid #e2e8f0', display: 'flex', alignItems: 'flex-start', gap: 14 }}>
                            <div style={{ width: 44, height: 44, borderRadius: 11, background: `${color}18`, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                                <Icon size={20} color={color} />
                            </div>
                            <div style={{ minWidth: 0 }}>
                                <p style={{ fontSize: '0.72rem', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.08em', margin: '0 0 4px' }}>{label}</p>
                                <p style={{ fontSize: '0.9rem', fontWeight: 600, color: '#1e293b', margin: 0, wordBreak: 'break-word' }}>{value}</p>
                            </div>
                        </div>
                    ))}
                </div>
            </div>

            {/* Form + Map side by side */}
            <div style={{ maxWidth: 1000, margin: '0 auto', padding: '3rem 1.5rem' }}>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '2rem' }}>

                    {/* Contact Form */}
                    <div style={{ background: '#fff', borderRadius: 16, padding: '2rem', border: '1px solid #e2e8f0' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: '1.5rem' }}>
                            <MessageSquare size={20} color="#1d4ed8" />
                            <h2 style={{ fontWeight: 700, fontSize: '1.2rem', color: '#0f172a', margin: 0 }}>Send Us a Message</h2>
                        </div>

                        {sent ? (
                            <div style={{ textAlign: 'center', padding: '2rem 0' }}>
                                <CheckCircle size={48} color="#22c55e" style={{ marginBottom: '1rem' }} />
                                <h3 style={{ fontWeight: 700, color: '#1e293b', margin: '0 0 0.5rem' }}>Message Sent!</h3>
                                <p style={{ color: '#64748b', fontSize: '0.9rem', margin: 0 }}>We'll get back to you within a few hours.</p>
                            </div>
                        ) : (
                            <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                                {[
                                    { key: 'name',    label: 'Your Name',    type: 'text',  placeholder: 'John Doe' },
                                    { key: 'phone',   label: 'Phone Number', type: 'tel',   placeholder: '+91 98765 43210' },
                                    { key: 'email',   label: 'Email',        type: 'email', placeholder: 'you@email.com' },
                                ].map(({ key, label, type, placeholder }) => (
                                    <div key={key}>
                                        <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, color: '#374151', marginBottom: 6 }}>{label}</label>
                                        <input
                                            type={type}
                                            placeholder={placeholder}
                                            value={form[key]}
                                            onChange={(e) => setForm({ ...form, [key]: e.target.value })}
                                            required={key !== 'email'}
                                            style={{ width: '100%', padding: '0.65rem 0.9rem', borderRadius: 9, border: '1px solid #d1d5db', fontSize: '0.9rem', color: '#1f2937', background: '#f9fafb', boxSizing: 'border-box', outline: 'none' }}
                                        />
                                    </div>
                                ))}
                                <div>
                                    <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, color: '#374151', marginBottom: 6 }}>Message</label>
                                    <textarea
                                        rows={4}
                                        placeholder="Describe your issue or ask a question…"
                                        value={form.message}
                                        onChange={(e) => setForm({ ...form, message: e.target.value })}
                                        required
                                        style={{ width: '100%', padding: '0.65rem 0.9rem', borderRadius: 9, border: '1px solid #d1d5db', fontSize: '0.9rem', color: '#1f2937', background: '#f9fafb', resize: 'vertical', boxSizing: 'border-box', outline: 'none', fontFamily: 'inherit' }}
                                    />
                                </div>
                                <button
                                    type="submit"
                                    style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, padding: '0.75rem', background: '#1d4ed8', color: '#fff', fontWeight: 700, borderRadius: 10, border: 'none', cursor: 'pointer', fontSize: '0.95rem' }}
                                >
                                    <Send size={16} /> Send Message
                                </button>
                            </form>
                        )}
                    </div>

                    {/* Info panel */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                        {/* Map placeholder */}
                        <div style={{ background: '#e2e8f0', borderRadius: 16, overflow: 'hidden', height: 220, display: 'flex', alignItems: 'center', justifyContent: 'center', border: '1px solid #cbd5e1' }}>
                            <div style={{ textAlign: 'center' }}>
                                <MapPin size={36} color="#94a3b8" style={{ marginBottom: 8 }} />
                                <p style={{ color: '#64748b', fontSize: '0.9rem', fontWeight: 600, margin: 0 }}>Main Street, Downtown</p>
                                <p style={{ color: '#94a3b8', fontSize: '0.8rem', margin: '4px 0 0' }}>Map integration coming soon</p>
                            </div>
                        </div>

                        {/* Quick actions */}
                        <div style={{ background: '#fff', borderRadius: 16, padding: '1.5rem', border: '1px solid #e2e8f0' }}>
                            <h3 style={{ fontWeight: 700, fontSize: '1rem', color: '#0f172a', margin: '0 0 1rem' }}>Quick Actions</h3>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                                <a href="/book-appointment" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0.75rem 1rem', background: '#eff6ff', borderRadius: 10, textDecoration: 'none', border: '1px solid #bfdbfe' }}>
                                    <span style={{ fontWeight: 600, color: '#1d4ed8', fontSize: '0.9rem' }}>Book an Appointment</span>
                                    <span style={{ color: '#1d4ed8' }}>→</span>
                                </a>
                                <a href="/track" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0.75rem 1rem', background: '#f0fdf4', borderRadius: 10, textDecoration: 'none', border: '1px solid #bbf7d0' }}>
                                    <span style={{ fontWeight: 600, color: '#15803d', fontSize: '0.9rem' }}>Track My Repair</span>
                                    <span style={{ color: '#15803d' }}>→</span>
                                </a>
                                <a href="/services" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0.75rem 1rem', background: '#fdf4ff', borderRadius: 10, textDecoration: 'none', border: '1px solid #e9d5ff' }}>
                                    <span style={{ fontWeight: 600, color: '#7e22ce', fontSize: '0.9rem' }}>View All Services</span>
                                    <span style={{ color: '#7e22ce' }}>→</span>
                                </a>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* FAQ */}
            <div style={{ background: '#fff', borderTop: '1px solid #e2e8f0', padding: '4rem 1.5rem' }}>
                <div style={{ maxWidth: 700, margin: '0 auto' }}>
                    <h2 style={{ fontWeight: 800, fontSize: '1.75rem', color: '#0f172a', textAlign: 'center', margin: '0 0 2rem' }}>Frequently Asked Questions</h2>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                        {faqs.map(({ q, a }, i) => (
                            <div key={i} style={{ background: '#f8fafc', borderRadius: 12, border: '1px solid #e2e8f0', overflow: 'hidden' }}>
                                <button
                                    onClick={() => setOpenFaq(openFaq === i ? null : i)}
                                    style={{ width: '100%', padding: '1rem 1.25rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'none', border: 'none', cursor: 'pointer', textAlign: 'left' }}
                                >
                                    <span style={{ fontWeight: 600, fontSize: '0.95rem', color: '#1e293b' }}>{q}</span>
                                    <span style={{ color: '#94a3b8', fontSize: '1.2rem', flexShrink: 0, marginLeft: 12 }}>{openFaq === i ? '−' : '+'}</span>
                                </button>
                                {openFaq === i && (
                                    <div style={{ padding: '0 1.25rem 1rem', fontSize: '0.875rem', color: '#64748b', lineHeight: 1.65 }}>
                                        {a}
                                    </div>
                                )}
                            </div>
                        ))}
                    </div>
                </div>
            </div>
        </div>
    );
}
