import {
    Smartphone, Battery, Droplets, Cpu, Wifi, Camera,
    Shield, Clock, Star, CheckCircle, Phone, ArrowRight
} from 'lucide-react';

const services = [
    {
        icon: Smartphone,
        title: 'Screen Replacement',
        description: 'Cracked or unresponsive screen? We replace displays for all major brands with genuine parts.',
        price: 'From ₹999',
        time: '1–2 hrs',
        color: '#3b82f6',
        bg: '#eff6ff',
    },
    {
        icon: Battery,
        title: 'Battery Replacement',
        description: 'Poor battery life or sudden shutdowns? We swap it out with a certified battery.',
        price: 'From ₹499',
        time: '30–60 min',
        color: '#22c55e',
        bg: '#f0fdf4',
    },
    {
        icon: Droplets,
        title: 'Water Damage Repair',
        description: 'Dropped your phone in water? Our technicians clean and restore water-damaged devices.',
        price: 'From ₹799',
        time: '24–48 hrs',
        color: '#06b6d4',
        bg: '#ecfeff',
    },
    {
        icon: Cpu,
        title: 'Charging Port Repair',
        description: 'Phone not charging? We clean or replace faulty charging ports and connectors.',
        price: 'From ₹399',
        time: '1–3 hrs',
        color: '#f59e0b',
        bg: '#fffbeb',
    },
    {
        icon: Wifi,
        title: 'Software & Unlocking',
        description: 'Factory reset, OS flashing, software unlock, and data recovery services.',
        price: 'From ₹299',
        time: '1–4 hrs',
        color: '#8b5cf6',
        bg: '#f5f3ff',
    },
    {
        icon: Camera,
        title: 'Camera Repair',
        description: 'Blurry photos or broken rear/front camera? We diagnose and fix camera module issues.',
        price: 'From ₹599',
        time: '2–4 hrs',
        color: '#ec4899',
        bg: '#fdf2f8',
    },
];

const brands = ['Apple', 'Samsung', 'OnePlus', 'Xiaomi', 'Realme', 'Oppo', 'Vivo', 'Google', 'Motorola', 'Nokia'];

const guarantees = [
    { icon: Shield, label: '2-Year Warranty', desc: 'All repairs backed by our warranty' },
    { icon: Clock, label: '48hr Promise', desc: 'Most repairs done within 48 hours' },
    { icon: Star, label: 'Genuine Parts', desc: 'Only certified components used' },
    { icon: CheckCircle, label: 'Free Diagnosis', desc: 'No charge if we can\'t fix it' },
];

export default function ServicesPage() {
    return (
        <div style={{ background: '#f8fafc' }}>

            {/* Hero */}
            <div style={{ background: 'linear-gradient(135deg, #1e293b 0%, #1e40af 100%)', padding: '4rem 1.5rem', textAlign: 'center' }}>
                <p style={{ color: '#93c5fd', fontWeight: 700, fontSize: '0.8rem', letterSpacing: '0.12em', textTransform: 'uppercase', marginBottom: '1rem' }}>
                    Professional Repair Services
                </p>
                <h1 style={{ color: '#ffffff', fontWeight: 800, fontSize: 'clamp(2rem, 5vw, 3rem)', margin: '0 0 1rem', lineHeight: 1.15 }}>
                    We Fix What Others Can't
                </h1>
                <p style={{ color: 'rgba(255,255,255,0.7)', fontSize: '1.1rem', maxWidth: 540, margin: '0 auto 2rem' }}>
                    Expert mobile repair for all brands. Fast turnaround, transparent pricing, and a warranty you can trust.
                </p>
                <a href="/book-appointment" style={{ display: 'inline-flex', alignItems: 'center', gap: 8, padding: '0.8rem 2rem', background: '#3b82f6', color: '#fff', fontWeight: 700, borderRadius: 10, textDecoration: 'none', fontSize: '1rem' }}>
                    Book a Repair <ArrowRight size={18} />
                </a>
            </div>

            {/* Guarantees strip */}
            <div style={{ background: '#fff', borderBottom: '1px solid #e2e8f0' }}>
                <div style={{ maxWidth: 900, margin: '0 auto', padding: '1.5rem', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '1.5rem' }}>
                    {guarantees.map(({ icon: Icon, label, desc }) => (
                        <div key={label} style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
                            <div style={{ width: 38, height: 38, borderRadius: 9, background: '#eff6ff', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                                <Icon size={18} color="#3b82f6" />
                            </div>
                            <div>
                                <p style={{ fontWeight: 700, fontSize: '0.9rem', color: '#1e293b', margin: 0 }}>{label}</p>
                                <p style={{ fontSize: '0.78rem', color: '#64748b', margin: '2px 0 0' }}>{desc}</p>
                            </div>
                        </div>
                    ))}
                </div>
            </div>

            {/* Services grid */}
            <div style={{ maxWidth: 1100, margin: '0 auto', padding: '4rem 1.5rem' }}>
                <div style={{ textAlign: 'center', marginBottom: '3rem' }}>
                    <h2 style={{ fontWeight: 800, fontSize: '2rem', color: '#0f172a', margin: '0 0 0.5rem' }}>Our Services</h2>
                    <p style={{ color: '#64748b', fontSize: '1rem' }}>Transparent pricing — no hidden charges, ever.</p>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '1.5rem' }}>
                    {services.map((s) => (
                        <div key={s.title} style={{ background: '#fff', borderRadius: 16, padding: '1.75rem', border: '1px solid #e2e8f0', transition: 'box-shadow 0.2s' }}>
                            <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: '1rem' }}>
                                <div style={{ width: 48, height: 48, borderRadius: 12, background: s.bg, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                    <s.icon size={24} color={s.color} />
                                </div>
                                <div style={{ textAlign: 'right' }}>
                                    <p style={{ fontWeight: 800, color: s.color, fontSize: '1rem', margin: 0 }}>{s.price}</p>
                                    <p style={{ fontSize: '0.75rem', color: '#94a3b8', margin: '2px 0 0' }}>⏱ {s.time}</p>
                                </div>
                            </div>
                            <h3 style={{ fontWeight: 700, fontSize: '1.1rem', color: '#1e293b', margin: '0 0 0.5rem' }}>{s.title}</h3>
                            <p style={{ fontSize: '0.875rem', color: '#64748b', lineHeight: 1.6, margin: 0 }}>{s.description}</p>
                        </div>
                    ))}
                </div>
            </div>

            {/* Supported brands */}
            <div style={{ background: '#fff', borderTop: '1px solid #e2e8f0', borderBottom: '1px solid #e2e8f0', padding: '3rem 1.5rem', textAlign: 'center' }}>
                <h2 style={{ fontWeight: 700, fontSize: '1.4rem', color: '#0f172a', marginBottom: '0.5rem' }}>Brands We Service</h2>
                <p style={{ color: '#64748b', fontSize: '0.9rem', marginBottom: '2rem' }}>All major smartphone brands — if we missed yours, just ask!</p>
                <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '0.75rem', maxWidth: 700, margin: '0 auto' }}>
                    {brands.map((b) => (
                        <span key={b} style={{ padding: '0.4rem 1.1rem', background: '#f1f5f9', borderRadius: 999, fontSize: '0.875rem', fontWeight: 600, color: '#475569', border: '1px solid #e2e8f0' }}>
                            {b}
                        </span>
                    ))}
                </div>
            </div>

            {/* CTA */}
            <div style={{ padding: '4rem 1.5rem', textAlign: 'center' }}>
                <h2 style={{ fontWeight: 800, fontSize: '1.75rem', color: '#0f172a', margin: '0 0 0.75rem' }}>Ready to get your device fixed?</h2>
                <p style={{ color: '#64748b', marginBottom: '1.5rem' }}>Book an appointment or walk in — we're open daily 9 AM to 8 PM.</p>
                <div style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap' }}>
                    <a href="/book-appointment" style={{ display: 'inline-flex', alignItems: 'center', gap: 8, padding: '0.75rem 1.75rem', background: '#1d4ed8', color: '#fff', fontWeight: 700, borderRadius: 10, textDecoration: 'none' }}>
                        Book Appointment
                    </a>
                    <a href="/contact" style={{ display: 'inline-flex', alignItems: 'center', gap: 8, padding: '0.75rem 1.75rem', border: '2px solid #1d4ed8', color: '#1d4ed8', fontWeight: 700, borderRadius: 10, textDecoration: 'none', background: 'transparent' }}>
                        <Phone size={17} /> Call Us
                    </a>
                </div>
            </div>
        </div>
    );
}
