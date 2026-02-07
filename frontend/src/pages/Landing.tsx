/**
 * Landing Page
 * Modern SaaS landing page with fully interactive elements
 */

import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { 
  Check, 
  ArrowRight, 
  Zap, 
  Shield, 
  BarChart3, 
  Users, 
  Globe,
  Sparkles,
  Menu,
  X
} from 'lucide-react';
import { useAppStore } from '@/store/appStore';

// Feature data
const features = [
  {
    icon: Zap,
    title: 'Lightning Fast',
    description: 'Optimized performance with 99.9% uptime guarantee for your business-critical operations.',
  },
  {
    icon: Shield,
    title: 'Enterprise Security',
    description: 'Bank-grade encryption, SOC 2 compliance, and advanced threat protection.',
  },
  {
    icon: BarChart3,
    title: 'Advanced Analytics',
    description: 'Real-time insights and customizable dashboards to track your growth.',
  },
  {
    icon: Users,
    title: 'Team Collaboration',
    description: 'Seamless teamwork with role-based access and shared workspaces.',
  },
  {
    icon: Globe,
    title: 'Global Infrastructure',
    description: 'Deploy across 30+ regions with automatic scaling and load balancing.',
  },
  {
    icon: Sparkles,
    title: 'AI-Powered',
    description: 'Smart automation and intelligent recommendations to boost productivity.',
  },
];

// Testimonials
const testimonials = [
  {
    quote: "This platform transformed how we manage our subscriptions. The pricing flexibility is unmatched.",
    author: "Sarah Chen",
    role: "CTO, TechFlow Inc.",
  },
  {
    quote: "The best investment we made this year. Our team's productivity increased by 40%.",
    author: "Michael Roberts",
    role: "CEO, GrowthLabs",
  },
  {
    quote: "Incredible support and rock-solid infrastructure. Highly recommended!",
    author: "Emily Watson",
    role: "VP Engineering, ScaleUp",
  },
];

export default function Landing() {
  const navigate = useNavigate();
  const { isAuthenticated, addToCart, showToast } = useAppStore();
  const [isVisible, setIsVisible] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    setIsVisible(true);
  }, []);

  const handleGetStarted = () => {
    if (isAuthenticated) {
      navigate('/pricing');
    } else {
      navigate('/register');
    }
  };

  const handleViewDemo = () => {
    showToast('Demo video coming soon!', 'success');
  };

  const handleAddToCart = (planId: string, planName: string, price: number) => {
    addToCart({
      id: planId,
      name: planName,
      description: `${planName} Plan`,
      price,
      quantity: 1,
      type: 'plan',
      interval: 'monthly',
    });
    navigate('/cart');
  };

  const scrollToSection = (id: string) => {
    const element = document.getElementById(id);
    if (element) {
      element.scrollIntoView({ behavior: 'smooth' });
    }
    setMobileMenuOpen(false);
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Navigation */}
      <nav className="fixed top-0 left-0 right-0 z-50 bg-background/80 backdrop-blur-md border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <Link to="/" className="flex items-center gap-2">
              <div className="w-8 h-8 bg-primary rounded-lg flex items-center justify-center">
                <Zap className="w-5 h-5 text-primary-foreground" />
              </div>
              <span className="text-xl font-bold">SaaSPlatform</span>
            </Link>
            
            {/* Desktop Navigation */}
            <div className="hidden md:flex items-center gap-8">
              <button onClick={() => scrollToSection('features')} className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors">
                Features
              </button>
              <button onClick={() => scrollToSection('pricing')} className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors">
                Pricing
              </button>
              <button onClick={() => scrollToSection('testimonials')} className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors">
                Testimonials
              </button>
            </div>
            
            <div className="hidden md:flex items-center gap-4">
              {isAuthenticated ? (
                <>
                  <Link to="/account">
                    <Button variant="ghost" size="sm">My Account</Button>
                  </Link>
                  <Link to="/cart">
                    <Button size="sm">Cart</Button>
                  </Link>
                </>
              ) : (
                <>
                  <Link to="/login">
                    <Button variant="ghost" size="sm">Sign In</Button>
                  </Link>
                  <Link to="/register">
                    <Button size="sm">Get Started</Button>
                  </Link>
                </>
              )}
            </div>

            {/* Mobile Menu Button */}
            <button 
              className="md:hidden p-2"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            >
              {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>
        </div>

        {/* Mobile Menu */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t bg-background">
            <div className="px-4 py-4 space-y-3">
              <button onClick={() => scrollToSection('features')} className="block w-full text-left py-2 text-sm font-medium">
                Features
              </button>
              <button onClick={() => scrollToSection('pricing')} className="block w-full text-left py-2 text-sm font-medium">
                Pricing
              </button>
              <button onClick={() => scrollToSection('testimonials')} className="block w-full text-left py-2 text-sm font-medium">
                Testimonials
              </button>
              <div className="pt-3 border-t space-y-2">
                {isAuthenticated ? (
                  <>
                    <Link to="/account" className="block w-full">
                      <Button variant="outline" className="w-full">My Account</Button>
                    </Link>
                    <Link to="/cart" className="block w-full">
                      <Button className="w-full">Cart</Button>
                    </Link>
                  </>
                ) : (
                  <>
                    <Link to="/login" className="block w-full">
                      <Button variant="outline" className="w-full">Sign In</Button>
                    </Link>
                    <Link to="/register" className="block w-full">
                      <Button className="w-full">Get Started</Button>
                    </Link>
                  </>
                )}
              </div>
            </div>
          </div>
        )}
      </nav>

      {/* Hero Section */}
      <section className="pt-32 pb-20 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto">
          <div className="text-center">
            <div 
              className={`transition-all duration-700 ${isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'}`}
            >
              <Badge variant="secondary" className="mb-6">
                🚀 Now with AI-powered insights
              </Badge>
            </div>
            <h1 
              className={`text-4xl sm:text-5xl lg:text-7xl font-bold tracking-tight mb-6 transition-all duration-700 delay-100 ${isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'}`}
            >
              Scale your business
              <br />
              <span className="text-primary">with confidence</span>
            </h1>
            <p 
              className={`text-lg sm:text-xl text-muted-foreground max-w-2xl mx-auto mb-10 transition-all duration-700 delay-200 ${isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'}`}
            >
              The complete subscription management platform for modern SaaS companies. 
              Flexible pricing, powerful analytics, and seamless integrations.
            </p>
            <div 
              className={`flex flex-col sm:flex-row items-center justify-center gap-4 transition-all duration-700 delay-300 ${isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'}`}
            >
              <Button size="lg" className="w-full sm:w-auto" onClick={handleGetStarted}>
                Start Free Trial
                <ArrowRight className="ml-2 w-4 h-4" />
              </Button>
              <Button variant="outline" size="lg" className="w-full sm:w-auto" onClick={handleViewDemo}>
                View Demo
              </Button>
            </div>
            <p 
              className={`text-sm text-muted-foreground mt-4 transition-all duration-700 delay-400 ${isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'}`}
            >
              14-day free trial • No credit card required
            </p>
          </div>
        </div>
      </section>

      {/* Stats Section */}
      <section className="py-12 border-y bg-muted/50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8">
            {[
              { value: '10K+', label: 'Active Users' },
              { value: '99.9%', label: 'Uptime' },
              { value: '50M+', label: 'API Calls/Day' },
              { value: '4.9/5', label: 'Customer Rating' },
            ].map((stat, index) => (
              <div key={index} className="text-center">
                <div className="text-3xl sm:text-4xl font-bold text-primary">{stat.value}</div>
                <div className="text-sm text-muted-foreground mt-1">{stat.label}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section id="features" className="py-24 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-16">
            <h2 className="text-3xl sm:text-4xl font-bold mb-4">
              Everything you need to scale
            </h2>
            <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
              Powerful features designed to help you manage subscriptions, 
              analyze growth, and delight your customers.
            </p>
          </div>
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8">
            {features.map((feature, index) => (
              <Card key={index} className="group hover:shadow-lg transition-shadow">
                <CardContent className="p-6">
                  <div className="w-12 h-12 bg-primary/10 rounded-lg flex items-center justify-center mb-4 group-hover:bg-primary/20 transition-colors">
                    <feature.icon className="w-6 h-6 text-primary" />
                  </div>
                  <h3 className="text-xl font-semibold mb-2">{feature.title}</h3>
                  <p className="text-muted-foreground">{feature.description}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Pricing Preview Section */}
      <section id="pricing" className="py-24 px-4 sm:px-6 lg:px-8 bg-muted/50">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-16">
            <h2 className="text-3xl sm:text-4xl font-bold mb-4">
              Simple, transparent pricing
            </h2>
            <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
              Choose the plan that fits your needs. All plans include a 14-day free trial.
            </p>
          </div>
          <div className="grid md:grid-cols-3 gap-8 max-w-5xl mx-auto">
            {/* Starter Plan */}
            <Card className="relative">
              <CardContent className="p-6">
                <h3 className="text-lg font-semibold mb-2">Starter</h3>
                <div className="flex items-baseline mb-4">
                  <span className="text-4xl font-bold">$29</span>
                  <span className="text-muted-foreground ml-2">/month</span>
                </div>
                <p className="text-sm text-muted-foreground mb-6">
                  Perfect for small teams getting started.
                </p>
                <ul className="space-y-3 mb-6">
                  {['5 users', '10 projects', '10GB storage', 'Basic support'].map((feature, i) => (
                    <li key={i} className="flex items-center text-sm">
                      <Check className="w-4 h-4 text-primary mr-2" />
                      {feature}
                    </li>
                  ))}
                </ul>
                <Button 
                  variant="outline" 
                  className="w-full"
                  onClick={() => handleAddToCart('starter', 'Starter', 29)}
                >
                  Get Started
                </Button>
              </CardContent>
            </Card>

            {/* Professional Plan */}
            <Card className="relative border-primary">
              <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                <Badge>Most Popular</Badge>
              </div>
              <CardContent className="p-6">
                <h3 className="text-lg font-semibold mb-2">Professional</h3>
                <div className="flex items-baseline mb-4">
                  <span className="text-4xl font-bold">$99</span>
                  <span className="text-muted-foreground ml-2">/month</span>
                </div>
                <p className="text-sm text-muted-foreground mb-6">
                  For growing teams with advanced needs.
                </p>
                <ul className="space-y-3 mb-6">
                  {['25 users', 'Unlimited projects', '100GB storage', 'Priority support', 'API access'].map((feature, i) => (
                    <li key={i} className="flex items-center text-sm">
                      <Check className="w-4 h-4 text-primary mr-2" />
                      {feature}
                    </li>
                  ))}
                </ul>
                <Button 
                  className="w-full"
                  onClick={() => handleAddToCart('professional', 'Professional', 99)}
                >
                  Get Started
                </Button>
              </CardContent>
            </Card>

            {/* Enterprise Plan */}
            <Card className="relative">
              <CardContent className="p-6">
                <h3 className="text-lg font-semibold mb-2">Enterprise</h3>
                <div className="flex items-baseline mb-4">
                  <span className="text-4xl font-bold">$299</span>
                  <span className="text-muted-foreground ml-2">/month</span>
                </div>
                <p className="text-sm text-muted-foreground mb-6">
                  For large organizations with custom requirements.
                </p>
                <ul className="space-y-3 mb-6">
                  {['Unlimited users', 'Unlimited projects', '1TB storage', '24/7 support', 'SSO', 'Custom integrations'].map((feature, i) => (
                    <li key={i} className="flex items-center text-sm">
                      <Check className="w-4 h-4 text-primary mr-2" />
                      {feature}
                    </li>
                  ))}
                </ul>
                <Button 
                  variant="outline" 
                  className="w-full"
                  onClick={() => handleAddToCart('enterprise', 'Enterprise', 299)}
                >
                  Contact Sales
                </Button>
              </CardContent>
            </Card>
          </div>
          
          <div className="text-center mt-8">
            <Link to="/pricing">
              <Button variant="outline" size="lg">
                View Full Pricing
                <ArrowRight className="ml-2 w-4 h-4" />
              </Button>
            </Link>
          </div>
        </div>
      </section>

      {/* Testimonials Section */}
      <section id="testimonials" className="py-24 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-16">
            <h2 className="text-3xl sm:text-4xl font-bold mb-4">
              Loved by teams worldwide
            </h2>
            <p className="text-lg text-muted-foreground">
              See what our customers have to say about their experience.
            </p>
          </div>
          <div className="grid md:grid-cols-3 gap-8">
            {testimonials.map((testimonial, index) => (
              <Card key={index}>
                <CardContent className="p-6">
                  <p className="text-muted-foreground mb-4 italic">
                    "{testimonial.quote}"
                  </p>
                  <div>
                    <p className="font-semibold">{testimonial.author}</p>
                    <p className="text-sm text-muted-foreground">{testimonial.role}</p>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-24 px-4 sm:px-6 lg:px-8 bg-primary text-primary-foreground">
        <div className="max-w-4xl mx-auto text-center">
          <h2 className="text-3xl sm:text-4xl font-bold mb-4">
            Ready to get started?
          </h2>
          <p className="text-lg opacity-90 mb-8">
            Join thousands of companies already scaling with our platform.
            Start your free trial today.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
            <Button size="lg" variant="secondary" onClick={handleGetStarted}>
              Start Free Trial
              <ArrowRight className="ml-2 w-4 h-4" />
            </Button>
            <Button size="lg" variant="outline" className="border-primary-foreground/20 hover:bg-primary-foreground/10" onClick={handleViewDemo}>
              Talk to Sales
            </Button>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-12 px-4 sm:px-6 lg:px-8 border-t">
        <div className="max-w-7xl mx-auto">
          <div className="grid md:grid-cols-4 gap-8 mb-8">
            <div>
              <Link to="/" className="flex items-center gap-2 mb-4">
                <div className="w-8 h-8 bg-primary rounded-lg flex items-center justify-center">
                  <Zap className="w-5 h-5 text-primary-foreground" />
                </div>
                <span className="text-xl font-bold">SaaSPlatform</span>
              </Link>
              <p className="text-sm text-muted-foreground">
                The complete subscription management platform for modern SaaS companies.
              </p>
            </div>
            <div>
              <h4 className="font-semibold mb-4">Product</h4>
              <ul className="space-y-2 text-sm text-muted-foreground">
                <li><button onClick={() => scrollToSection('features')} className="hover:text-foreground">Features</button></li>
                <li><Link to="/pricing" className="hover:text-foreground">Pricing</Link></li>
                <li><button onClick={() => showToast('Integrations coming soon!', 'success')} className="hover:text-foreground">Integrations</button></li>
                <li><button onClick={() => showToast('Changelog coming soon!', 'success')} className="hover:text-foreground">Changelog</button></li>
              </ul>
            </div>
            <div>
              <h4 className="font-semibold mb-4">Company</h4>
              <ul className="space-y-2 text-sm text-muted-foreground">
                <li><button onClick={() => showToast('About page coming soon!', 'success')} className="hover:text-foreground">About</button></li>
                <li><button onClick={() => showToast('Blog coming soon!', 'success')} className="hover:text-foreground">Blog</button></li>
                <li><button onClick={() => showToast('Careers page coming soon!', 'success')} className="hover:text-foreground">Careers</button></li>
                <li><button onClick={() => showToast('Contact form coming soon!', 'success')} className="hover:text-foreground">Contact</button></li>
              </ul>
            </div>
            <div>
              <h4 className="font-semibold mb-4">Legal</h4>
              <ul className="space-y-2 text-sm text-muted-foreground">
                <li><button onClick={() => showToast('Privacy policy coming soon!', 'success')} className="hover:text-foreground">Privacy</button></li>
                <li><button onClick={() => showToast('Terms of service coming soon!', 'success')} className="hover:text-foreground">Terms</button></li>
                <li><button onClick={() => showToast('Security info coming soon!', 'success')} className="hover:text-foreground">Security</button></li>
              </ul>
            </div>
          </div>
          <div className="pt-8 border-t text-center text-sm text-muted-foreground">
            © 2024 SaaSPlatform. All rights reserved.
          </div>
        </div>
      </footer>
    </div>
  );
}
