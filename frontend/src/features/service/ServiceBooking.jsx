import { useState } from 'react';
import { Card } from '../../components/ui/card';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { Label } from '../../components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '../../components/ui/select';
import { toast } from 'sonner';
import { Smartphone, Calculator, CheckCircle2, RefreshCw } from 'lucide-react';

const deviceModels = [
    'iPhone 12', 'iPhone 13', 'iPhone 14', 'iPhone 15',
    'Samsung Galaxy S21', 'Samsung Galaxy S22', 'Samsung Galaxy S23',
    'OnePlus 9', 'OnePlus 10', 'OnePlus 11',
    'Xiaomi 11', 'Xiaomi 12', 'Xiaomi 13',
    'Other'
];

const commonIssues = [
    'Screen Replacement',
    'Battery Replacement',
    'Charging Port Repair',
    'Camera Repair',
    'Water Damage',
    'Software Issue',
    'Speaker Repair',
    'Button Repair',
    'Other'
];

export default function ServiceBooking() {
    const [formData, setFormData] = useState({
        customer_name: '',
        customer_phone: '',
        customer_email: '',
        device_model: '',
        problem: '',
        issue_type: '',
    });
    const [estimate, setEstimate] = useState(null);
    const [submitted, setSubmitted] = useState(false);

    const handleSubmit = async (e) => {
        e.preventDefault();

        // Logic kept from original
        let basePrice = 0;
        if (formData.issue_type === 'Screen Replacement') basePrice = 3000;
        else if (formData.issue_type === 'Battery Replacement') basePrice = 1500;
        else if (formData.issue_type === 'Charging Port Repair') basePrice = 800;
        else if (formData.issue_type === 'Camera Repair') basePrice = 2500;
        else if (formData.issue_type === 'Water Damage') basePrice = 2000;
        else if (formData.issue_type === 'Software Issue') basePrice = 500;
        else if (formData.issue_type === 'Speaker Repair') basePrice = 600;
        else if (formData.issue_type === 'Button Repair') basePrice = 400;
        else basePrice = 1000;

        if (formData.device_model.includes('iPhone 15') || formData.device_model.includes('S23')) {
            basePrice *= 1.3;
        } else if (formData.device_model.includes('iPhone 14') || formData.device_model.includes('S22')) {
            basePrice *= 1.2;
        }

        const estimatedPrice = Math.round(basePrice);

        setEstimate({
            min: Math.round(estimatedPrice * 0.8),
            max: Math.round(estimatedPrice * 1.2),
            average: estimatedPrice,
        });

        setSubmitted(true);
        toast.success('Price estimate generated!');
    };

    return (
        <div className="min-h-screen bg-background flex flex-col justify-center py-12 px-4 sm:px-6 lg:px-8 animate-in fade-in duration-500">
            <div className="max-w-3xl mx-auto w-full space-y-8">
                <div className="text-center">
                    <h1 className="text-4xl font-extrabold tracking-tight bg-gradient-to-r from-primary to-purple-600 bg-clip-text text-transparent">
                        Service Booking & Estimator
                    </h1>
                    <p className="mt-2 text-lg text-muted-foreground">
                        Get an instant quote for your device repair
                    </p>
                </div>

                <Card className="glass-dark border-primary/20 shadow-2xl overflow-hidden p-8">
                    {!submitted ? (
                        <form onSubmit={handleSubmit} className="space-y-6">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                <div className="space-y-2">
                                    <Label>Full Name</Label>
                                    <Input
                                        value={formData.customer_name}
                                        onChange={e => setFormData({ ...formData, customer_name: e.target.value })}
                                        required placeholder="John Doe"
                                        className="bg-secondary/50"
                                    />
                                </div>
                                <div className="space-y-2">
                                    <Label>Phone Number</Label>
                                    <Input
                                        value={formData.customer_phone}
                                        onChange={e => setFormData({ ...formData, customer_phone: e.target.value })}
                                        required placeholder="+91 98765 43210"
                                        className="bg-secondary/50"
                                    />
                                </div>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                <div className="space-y-2">
                                    <Label>Device Model</Label>
                                    <Select value={formData.device_model} onValueChange={v => setFormData({ ...formData, device_model: v })}>
                                        <SelectTrigger className="bg-secondary/50"><SelectValue placeholder="Select Device" /></SelectTrigger>
                                        <SelectContent>
                                            {deviceModels.map(m => <SelectItem key={m} value={m}>{m}</SelectItem>)}
                                        </SelectContent>
                                    </Select>
                                </div>
                                <div className="space-y-2">
                                    <Label>Issue Type</Label>
                                    <Select value={formData.issue_type} onValueChange={v => setFormData({ ...formData, issue_type: v })}>
                                        <SelectTrigger className="bg-secondary/50"><SelectValue placeholder="Select Issue" /></SelectTrigger>
                                        <SelectContent>
                                            {commonIssues.map(i => <SelectItem key={i} value={i}>{i}</SelectItem>)}
                                        </SelectContent>
                                    </Select>
                                </div>
                            </div>

                            <div className="space-y-2">
                                <Label>Detailed Problem Description</Label>
                                <Input
                                    value={formData.problem}
                                    onChange={e => setFormData({ ...formData, problem: e.target.value })}
                                    required placeholder="Describe specific symptoms..."
                                    className="bg-secondary/50 h-12"
                                />
                            </div>

                            <Button type="submit" size="lg" className="w-full text-lg font-bold shadow-lg shadow-primary/25">
                                <Calculator className="w-5 h-5 mr-2" /> Calculate Estimate
                            </Button>
                        </form>
                    ) : (
                        <div className="text-center space-y-8 animate-in zoom-in-50 duration-300">
                            <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-green-100 dark:bg-green-900/30">
                                <CheckCircle2 className="h-10 w-10 text-green-600 dark:text-green-400" />
                            </div>

                            <div className="space-y-2">
                                <h2 className="text-3xl font-bold">Estimated Cost</h2>
                                <div className="text-5xl font-black text-primary tracking-tight py-4">
                                    ₹{estimate.average.toLocaleString()}
                                </div>
                                <p className="text-muted-foreground">
                                    Range: ₹{estimate.min.toLocaleString()} - ₹{estimate.max.toLocaleString()}
                                </p>
                            </div>

                            <div className="bg-secondary/50 p-4 rounded-xl text-left max-w-sm mx-auto space-y-2 border">
                                <div className="flex items-center gap-2 font-medium">
                                    <Smartphone className="w-4 h-4" />
                                    {formData.device_model}
                                </div>
                                <p className="text-sm text-muted-foreground indent-6">
                                    {formData.issue_type}
                                </p>
                            </div>

                            <Button
                                variant="outline"
                                onClick={() => {
                                    setSubmitted(false);
                                    setEstimate(null);
                                }}
                                className="gap-2"
                            >
                                <RefreshCw className="w-4 h-4" /> New Estimate
                            </Button>
                        </div>
                    )}
                </Card>
            </div>
        </div>
    );
}
