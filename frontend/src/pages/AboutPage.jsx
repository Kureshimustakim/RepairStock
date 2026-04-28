import { Shield, Clock, Star, Users, Wrench, Award, Heart, MapPin } from 'lucide-react';

const milestones = [
    { year: '2018', title: 'Founded', desc: 'Started as a small kiosk with a passion for fixing phones.' },
    { year: '2020', title: 'Expanded', desc: 'Moved to our current shop. Added 3 technicians and wholesale services.' },
    { year: '2022', title: 'Certified', desc: 'Became an authorised repair partner for multiple brands.' },
    { year: '2024', title: 'Going Digital', desc: 'Launched online booking and real-time repair tracking for customers.' },
];

const values = [
    { icon: Shield, label: 'Honesty', desc: "Transparent diagnosis and pricing. You only pay what you're quoted.", color: '#3b82f6', bg: '#eff6ff' },
    { icon: Clock,  label: 'Speed',   desc: 'We respect your time. Most repairs done same day.',               color: '#f59e0b', bg: '#fffbeb' },
    { icon: Star,   label: 'Quality', desc: 'Genuine parts only. Every repair passes a 10-point quality check.', color: '#8b5cf6', bg: '#f5f3ff' },
    { icon: Heart,  label: 'Care',    desc: 'Your device is handled with care — as if it were our own.',        color: '#ec4899', bg: '#fdf2f8' },
];

const team = [
    { name: 'Ravi Kumar',   role: 'Founder & Head Technician', initials: 'RK', color: '#3b82f6' },
    { name: 'Priya Sharma', role: 'Senior Technician',         initials: 'PS', color: '#8b5cf6' },
    { name: 'Amit Verma',   role: 'Wholesale Manager',         initials: 'AV', color: '#22c55e' },
    { name: 'Sara Khan',    role: 'Customer Relations',        initials: 'SK', color: '#f59e0b' },
];

const stats = [
    { value: '6+',    label: 'Years in Business' },
    { value: '15K+',  label: 'Devices Repaired' },
    { value: '98%',   label: 'Customer Satisfaction' },
    { value: '2 Yr',  label: 'Repair Warranty' },
];

export default function AboutPage() {
    return (
        <div style={{ background: '#f8fafc' }}>

            {/* Hero */}
            <div style={{ background: 'linear-gradient(135deg, #0f172a 0%, #1e3a8a 100%)', padding: '4.5rem 1.5rem', textAlign: 'center' }}>
                <p style={{ color: '#93c5fd', fontWeight: 700, fontSize: '0.78rem', letterSpacing: '0.12em', textTransform: 'uppercase', marginBottom: '1rem' }}>
                    Our Story
                </p>
                <h1 style={{ color: '#ffffff', fontWeight: 800, fontSize: 'clamp(2rem, 5vw, 3rem)', margin: '0 0 1rem', lineHeight: 1.15 }}>
                    Built on Trust, Run by Experts
                </h1>
                <p style={{ color: 'rgba(255,255,255,0.7)', fontSize: '1.05rem', maxWidth: 540, margin: '0 auto' }}>
                    RepairStock started with one goal — give every customer a fast, honest, and reliable repair experience. Six years later, that's still all we care about.
                </p>
            </div>

            {/* Stats */}
            <div style={{ background: '#fff', borderBottom: '1px solid #e2e8f0' }}>
                <div style={{ maxWidth: 900, margin: '0 auto', padding: '2.5rem 1.5rem', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '2rem', textAlign: 'center' }}>
                    {stats.map(({ value, label }) => (
                        <div key={label}>
                            <p style={{ fontWeight: 800, fontSize: '2rem', color: '#1d4ed8', margin: 0 }}>{value}</p>
                            <p style={{ fontSize: '0.85rem', color: '#64748b', margin: '4px 0 0', fontWeight: 500 }}>{label}</p>
                        </div>
                    ))}
                </div>
            </div>

            {/* Mission */}
            <div style={{ maxWidth: 780, margin: '0 auto', padding: '4rem 1.5rem', textAlign: 'center' }}>
                <h2 style={{ fontWeight: 800, fontSize: '1.75rem', color: '#0f172a', margin: '0 0 1rem' }}>Our Mission</h2>
                <p style={{ fontSize: '1.05rem', color: '#475569', lineHeight: 1.75, margin: 0 }}>
                    We believe every customer deserves a repair shop they can actually trust — one that tells them the truth about what's wrong, charges a fair price, and stands behind their work. That's RepairStock.
                </p>
            </div>

            {/* Values */}
            <div style={{ background: '#fff', borderTop: '1px solid #e2e8f0', borderBottom: '1px solid #e2e8f0', padding: '4rem 1.5rem' }}>
                <div style={{ maxWidth: 1000, margin: '0 auto' }}>
                    <h2 style={{ fontWeight: 800, fontSize: '1.75rem', color: '#0f172a', textAlign: 'center', margin: '0 0 2.5rem' }}>What We Stand For</h2>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '1.5rem' }}>
                        {values.map(({ icon: Icon, label, desc, color, bg }) => (
                            <div key={label} style={{ background: '#f8fafc', borderRadius: 16, padding: '1.75rem', border: '1px solid #e2e8f0' }}>
                                <div style={{ width: 46, height: 46, borderRadius: 12, background: bg, display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '1rem' }}>
                                    <Icon size={22} color={color} />
                                </div>
                                <h3 style={{ fontWeight: 700, fontSize: '1rem', color: '#1e293b', margin: '0 0 0.5rem' }}>{label}</h3>
                                <p style={{ fontSize: '0.86rem', color: '#64748b', lineHeight: 1.6, margin: 0 }}>{desc}</p>
                            </div>
                        ))}
                    </div>
                </div>
            </div>

            {/* Timeline */}
            <div style={{ maxWidth: 700, margin: '0 auto', padding: '4rem 1.5rem' }}>
                <h2 style={{ fontWeight: 800, fontSize: '1.75rem', color: '#0f172a', textAlign: 'center', margin: '0 0 2.5rem' }}>Our Journey</h2>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem', position: 'relative' }}>
                    {milestones.map(({ year, title, desc }, i) => (
                        <div key={year} style={{ display: 'flex', gap: '1.5rem', alignItems: 'flex-start' }}>
                            <div style={{ textAlign: 'center', flexShrink: 0, width: 60 }}>
                                <div style={{ width: 44, height: 44, borderRadius: '50%', background: '#1d4ed8', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto' }}>
                                    <span style={{ color: '#fff', fontWeight: 800, fontSize: '0.75rem' }}>{year}</span>
                                </div>
                            </div>
                            <div style={{ paddingTop: 10, flex: 1 }}>
                                <h3 style={{ fontWeight: 700, fontSize: '1rem', color: '#1e293b', margin: '0 0 0.3rem' }}>{title}</h3>
                                <p style={{ fontSize: '0.875rem', color: '#64748b', margin: 0 }}>{desc}</p>
                            </div>
                        </div>
                    ))}
                </div>
            </div>

            {/* Team */}
            <div style={{ background: '#fff', borderTop: '1px solid #e2e8f0', padding: '4rem 1.5rem' }}>
                <div style={{ maxWidth: 900, margin: '0 auto' }}>
                    <h2 style={{ fontWeight: 800, fontSize: '1.75rem', color: '#0f172a', textAlign: 'center', margin: '0 0 0.5rem' }}>Meet the Team</h2>
                    <p style={{ color: '#64748b', textAlign: 'center', marginBottom: '2.5rem', fontSize: '0.95rem' }}>The people who make it happen every day.</p>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '1.5rem', textAlign: 'center' }}>
                        {team.map(({ name, role, initials, color }) => (
                            <div key={name} style={{ padding: '1.5rem 1rem' }}>
                                <div style={{ width: 64, height: 64, borderRadius: '50%', background: color, display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 1rem', color: '#fff', fontWeight: 800, fontSize: '1.2rem' }}>
                                    {initials}
                                </div>
                                <p style={{ fontWeight: 700, color: '#1e293b', margin: '0 0 0.25rem', fontSize: '0.95rem' }}>{name}</p>
                                <p style={{ fontSize: '0.8rem', color: '#64748b', margin: 0 }}>{role}</p>
                            </div>
                        ))}
                    </div>
                </div>
            </div>

            {/* Location CTA */}
            <div style={{ background: '#f1f5f9', borderTop: '1px solid #e2e8f0', padding: '3rem 1.5rem', textAlign: 'center' }}>
                <MapPin size={28} color="#1d4ed8" style={{ marginBottom: '0.75rem' }} />
                <h3 style={{ fontWeight: 700, fontSize: '1.25rem', color: '#1e293b', margin: '0 0 0.4rem' }}>Find Us</h3>
                <p style={{ color: '#64748b', fontSize: '0.95rem', margin: '0 0 1.25rem' }}>Main Street, Downtown · Open daily 9 AM – 8 PM · +91 98765 43210</p>
                <a href="/contact" style={{ display: 'inline-flex', alignItems: 'center', gap: 8, padding: '0.7rem 1.75rem', background: '#1d4ed8', color: '#fff', fontWeight: 700, borderRadius: 10, textDecoration: 'none', fontSize: '0.95rem' }}>
                    Get Directions
                </a>
            </div>
        </div>
    );
}
