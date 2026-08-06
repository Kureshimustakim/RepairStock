/**
 * Public Website Layout
 * Customer-facing website for appointments, repairs tracking, and service information
 * Mobile-first and SEO optimized
 */

import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
    Menu, X, Smartphone, MapPin, Phone, Clock,
    Facebook, Instagram, Twitter, Mail, LogIn, Store
} from 'lucide-react';
import { Button } from '../ui/button';

const PublicLayout = ({ children }) => {
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
    const location = useLocation();

    const navigation = [
        { name: 'Home', href: '/' },
        { name: 'Services', href: '/services' },
        { name: 'Track Repair', href: '/track' },
        { name: 'Book Appointment', href: '/book-appointment' },
        { name: 'About Us', href: '/about' },
        { name: 'Contact', href: '/contact' },
    ];

    const isActive = (path) => location.pathname === path;

    return (
        <div className="min-h-screen bg-neutral-50 flex flex-col">
            {/* Header/Navigation */}
            <header className="bg-white border-b border-neutral-200 sticky top-0 z-40 shadow-sm">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                    <div className="h-16 flex items-center justify-between">
                        {/* Logo */}
                        <Link to="/" className="flex items-center space-x-2">
                            <div className="w-8 h-8 rounded-full bg-black flex items-center justify-center">
                                <svg width="14" height="14" viewBox="0 0 32 32" fill="none">
                                    <polygon points="16,4 28,27 4,27" fill="white" />
                                </svg>
                            </div>
                            <div>
                                <h1 className="text-lg font-bold text-neutral-900 leading-none">RepairStock</h1>
                                <p className="text-[10px] text-neutral-400 font-medium">Real Mobile Care</p>
                            </div>
                        </Link>

                        {/* Desktop Navigation */}
                        <nav className="hidden lg:flex items-center space-x-1">
                            {navigation.map((item) => (
                                <Link
                                    key={item.href}
                                    to={item.href}
                                    className={`px-4 py-2 text-sm font-medium rounded-lg transition-colors ${isActive(item.href)
                                        ? 'text-primary-600 bg-primary-50'
                                        : 'text-neutral-600 hover:text-primary-600 hover:bg-neutral-50'
                                        }`}
                                >
                                    {item.name}
                                </Link>
                            ))}
                        </nav>

                        {/* CTA & Mobile Menu */}
                        <div className="flex items-center space-x-2">
                            <Link to="/book-appointment" className="hidden sm:block">
                                <Button className="bg-primary-500 hover:bg-primary-600 text-white">
                                    Book Now
                                </Button>
                            </Link>
                            <div className="hidden sm:flex items-center space-x-2 pl-2 border-l border-neutral-200">
                                <Link to="/login">
                                    <Button variant="outline" size="sm" className="flex items-center gap-1.5 text-neutral-600">
                                        <LogIn size={15} />
                                        Staff Login
                                    </Button>
                                </Link>
                                <Link to="/retailer/login">
                                    <Button variant="outline" size="sm" className="flex items-center gap-1.5 text-indigo-600 border-indigo-200 hover:bg-indigo-50">
                                        <Store size={15} />
                                        Retailer Portal
                                    </Button>
                                </Link>
                            </div>

                            <button
                                onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                                className="lg:hidden p-2 hover:bg-neutral-100 rounded-lg transition-colors"
                            >
                                {mobileMenuOpen ? <X size={24} /> : <Menu size={24} />}
                            </button>
                        </div>
                    </div>

                    {/* Mobile Navigation */}
                    {mobileMenuOpen && (
                        <div className="lg:hidden border-t border-neutral-200 py-4 space-y-2">
                            {navigation.map((item) => (
                                <Link
                                    key={item.href}
                                    to={item.href}
                                    onClick={() => setMobileMenuOpen(false)}
                                    className={`block px-4 py-2 rounded-lg text-sm font-medium transition-colors ${isActive(item.href)
                                        ? 'text-primary-600 bg-primary-50'
                                        : 'text-neutral-600 hover:bg-neutral-50'
                                        }`}
                                >
                                    {item.name}
                                </Link>
                            ))}
                            <div className="pt-2 border-t border-neutral-100 space-y-2">
                                <Link to="/book-appointment" className="block" onClick={() => setMobileMenuOpen(false)}>
                                    <Button className="w-full bg-primary-500 hover:bg-primary-600 text-white">
                                        Book Appointment
                                    </Button>
                                </Link>
                                <Link to="/login" className="block" onClick={() => setMobileMenuOpen(false)}>
                                    <Button variant="outline" className="w-full flex items-center justify-center gap-2 text-neutral-600">
                                        <LogIn size={15} />
                                        Staff Login
                                    </Button>
                                </Link>
                                <Link to="/retailer/login" className="block" onClick={() => setMobileMenuOpen(false)}>
                                    <Button variant="outline" className="w-full flex items-center justify-center gap-2 text-indigo-600 border-indigo-200">
                                        <Store size={15} />
                                        Retailer Portal
                                    </Button>
                                </Link>
                            </div>
                        </div>
                    )}
                </div>
            </header>

            {/* Main Content */}
            <main className="flex-1">
                {children}
            </main>

            {/* Footer */}
            <footer style={{ background: '#0f172a', color: '#94a3b8', marginTop: '4rem' }}>
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
                    {/* Newsletter */}
                    <div style={{ background: 'linear-gradient(to right, #192953, #1e40af)', borderRadius: 12, padding: '2rem', marginBottom: '3rem' }}>
                        <div className="grid md:grid-cols-2 gap-6 items-center">
                            <div>
                                <h3 style={{ color: '#ffffff', fontWeight: 700, fontSize: '1.25rem', marginBottom: '0.4rem' }}>Subscribe to Our Updates</h3>
                                <p style={{ color: 'rgba(255,255,255,0.75)', fontSize: '0.9rem' }}>Get repair tips, special offers, and service updates</p>
                            </div>
                            <div className="flex flex-col sm:flex-row gap-2">
                                <input
                                    type="email"
                                    placeholder="Enter your email"
                                    style={{ flex: 1, padding: '0.75rem 1rem', borderRadius: 8, border: 'none', fontSize: '0.9rem', color: '#1f2937', background: '#ffffff', minWidth: 0 }}
                                />
                                <button style={{ padding: '0.75rem 1.25rem', background: '#ffffff', color: '#1d4ed8', fontWeight: 700, borderRadius: 8, border: 'none', cursor: 'pointer', fontSize: '0.9rem', whiteSpace: 'nowrap', flexShrink: 0 }}>
                                    Subscribe
                                </button>
                            </div>
                        </div>
                    </div>

                    {/* Footer columns */}
                    <div className="grid md:grid-cols-4 gap-8" style={{ marginBottom: '2rem' }}>
                        {/* About */}
                        <div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1rem' }}>
                                <Smartphone size={18} color="#ffffff" />
                                <span style={{ color: '#ffffff', fontWeight: 700, fontSize: '1rem' }}>RepairStock</span>
                            </div>
                            <p style={{ color: '#94a3b8', fontSize: '0.875rem', lineHeight: 1.6, marginBottom: '1rem' }}>
                                Your trusted mobile repair shop in town. Fast, reliable, and professional service.
                            </p>
                            <div style={{ display: 'flex', gap: '1rem' }}>
                                {[Facebook, Instagram, Twitter].map((Icon, i) => (
                                    <a key={i} href="#" style={{ color: '#64748b' }}><Icon size={20} /></a>
                                ))}
                            </div>
                        </div>

                        {/* Services */}
                        <div>
                            <h4 style={{ color: '#ffffff', fontWeight: 600, marginBottom: '1rem', fontSize: '0.95rem' }}>Services</h4>
                            <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                                {['Screen Repair', 'Battery Replacement', 'Charging Port', 'Water Damage'].map(s => (
                                    <li key={s}><a href="#" style={{ color: '#94a3b8', fontSize: '0.875rem', textDecoration: 'none' }}>{s}</a></li>
                                ))}
                            </ul>
                        </div>

                        {/* Company */}
                        <div>
                            <h4 style={{ color: '#ffffff', fontWeight: 600, marginBottom: '1rem', fontSize: '0.95rem' }}>Company</h4>
                            <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                                {[['About Us', '/about'], ['Blog', '#'], ['Gallery', '#'], ['FAQ', '#']].map(([label, href]) => (
                                    <li key={label}><a href={href} style={{ color: '#94a3b8', fontSize: '0.875rem', textDecoration: 'none' }}>{label}</a></li>
                                ))}
                            </ul>
                        </div>

                        {/* Contact */}
                        <div>
                            <h4 style={{ color: '#ffffff', fontWeight: 600, marginBottom: '1rem', fontSize: '0.95rem' }}>Contact</h4>
                            <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                                {[
                                    [MapPin, 'Main Street, Downtown'],
                                    [Phone, '+91 98765 43210'],
                                    [Clock, '9 AM - 8 PM, Daily'],
                                    [Mail, 'info@repairstock.com'],
                                ].map(([Icon, text]) => (
                                    <li key={text} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: '#94a3b8', fontSize: '0.875rem' }}>
                                        <Icon size={16} color="#64748b" />
                                        <span>{text}</span>
                                    </li>
                                ))}
                            </ul>
                        </div>
                    </div>

                    {/* Bottom bar */}
                    <div style={{ borderTop: '1px solid #1e293b', paddingTop: '1.5rem', display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '1rem' }}>
                        <div style={{ display: 'flex', gap: '1.5rem', flexWrap: 'wrap' }}>
                            {['Privacy Policy', 'Terms & Conditions', 'Disclaimer'].map(l => (
                                <a key={l} href="#" style={{ color: '#64748b', fontSize: '0.8rem', textDecoration: 'none' }}>{l}</a>
                            ))}
                        </div>
                        <p style={{ color: '#475569', fontSize: '0.8rem' }}>© {new Date().getFullYear()} RepairStock. All rights reserved.</p>
                        <a href="#" style={{ color: '#3b82f6', fontSize: '0.8rem', textDecoration: 'none' }}>Back to Top ↑</a>
                    </div>

                    {/* Trust badges */}
                    <div style={{ borderTop: '1px solid #1e293b', paddingTop: '1.25rem', marginTop: '1.25rem', display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '1.5rem' }}>
                        {['Licensed & Insured', '2 Year Warranty', '48hr Service Promise', 'Family Trusted'].map(b => (
                            <span key={b} style={{ color: '#64748b', fontSize: '0.78rem' }}>✓ {b}</span>
                        ))}
                    </div>
                </div>
            </footer>
        </div>
    );
};

export default PublicLayout;
