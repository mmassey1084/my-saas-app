/**
 * Pricing Page
 * Detailed pricing page with plan comparison, billing interval toggle, and Add to Cart functionality
 */

import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';

import { 
  Check, 
  X, 
  HelpCircle, 
  ArrowRight,
  Zap,
  Building2,
  Crown,
  ShoppingCart,
  Plus,
  Minus
} from 'lucide-react';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { useAppStore } from '@/store/appStore';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';

// Plan data
const plans = [
  {
    id: 'starter',
    name: 'Starter',
    description: 'Perfect for small teams getting started',
    icon: Zap,
    monthlyPrice: 29,
    yearlyPrice: 24,
    yearlyDiscount: 20,
    features: [
      { name: 'Users', value: '5', included: true },
      { name: 'Projects', value: '10', included: true },
      { name: 'Storage', value: '10GB', included: true },
      { name: 'API Access', value: '1,000 calls/day', included: true },
      { name: 'Basic Support', value: 'Email', included: true },
      { name: 'Advanced Analytics', value: '', included: false },
      { name: 'SSO', value: '', included: false },
      { name: 'Custom Integrations', value: '', included: false },
    ],
    cta: 'Get Started',
    popular: false,
  },
  {
    id: 'professional',
    name: 'Professional',
    description: 'For growing teams with advanced needs',
    icon: Building2,
    monthlyPrice: 99,
    yearlyPrice: 79,
    yearlyDiscount: 20,
    features: [
      { name: 'Users', value: '25', included: true },
      { name: 'Projects', value: 'Unlimited', included: true },
      { name: 'Storage', value: '100GB', included: true },
      { name: 'API Access', value: '10,000 calls/day', included: true },
      { name: 'Priority Support', value: 'Chat & Email', included: true },
      { name: 'Advanced Analytics', value: 'Full Access', included: true },
      { name: 'SSO', value: '', included: false },
      { name: 'Custom Integrations', value: '', included: false },
    ],
    cta: 'Get Started',
    popular: true,
  },
  {
    id: 'enterprise',
    name: 'Enterprise',
    description: 'For large organizations with custom requirements',
    icon: Crown,
    monthlyPrice: 299,
    yearlyPrice: 239,
    yearlyDiscount: 20,
    features: [
      { name: 'Users', value: 'Unlimited', included: true },
      { name: 'Projects', value: 'Unlimited', included: true },
      { name: 'Storage', value: '1TB', included: true },
      { name: 'API Access', value: 'Unlimited', included: true },
      { name: '24/7 Support', value: 'Dedicated', included: true },
      { name: 'Advanced Analytics', value: 'Full + Custom', included: true },
      { name: 'SSO', value: 'SAML & OIDC', included: true },
      { name: 'Custom Integrations', value: 'Included', included: true },
    ],
    cta: 'Contact Sales',
    popular: false,
  },
];

// Add-on data
const addOns = [
  {
    id: 'additional-users',
    name: 'Additional Users',
    description: 'Add more users to your plan',
    monthlyPrice: 10,
    yearlyPrice: 8,
    unit: 'per user',
    compatible: ['starter', 'professional'],
  },
  {
    id: 'extra-storage',
    name: 'Extra Storage',
    description: 'Expand your storage capacity',
    monthlyPrice: 5,
    yearlyPrice: 4,
    unit: 'per 10GB',
    compatible: ['starter', 'professional', 'enterprise'],
  },
  {
    id: 'premium-support',
    name: 'Premium Support',
    description: 'Get priority support with SLA',
    monthlyPrice: 199,
    yearlyPrice: 159,
    unit: 'flat',
    compatible: ['professional', 'enterprise'],
  },
  {
    id: 'api-boost',
    name: 'API Boost',
    description: 'Higher API rate limits',
    monthlyPrice: 49,
    yearlyPrice: 39,
    unit: 'flat',
    compatible: ['professional', 'enterprise'],
  },
];

export default function Pricing() {
  const navigate = useNavigate();
  const { addToCart, showToast } = useAppStore();
  const [isYearly, setIsYearly] = useState(false);
  const [selectedPlan, setSelectedPlan] = useState<string | null>(null);
  const [showAddOnDialog, setShowAddOnDialog] = useState(false);
  const [selectedPlanForAddOns, setSelectedPlanForAddOns] = useState<typeof plans[0] | null>(null);
  const [addonQuantities, setAddonQuantities] = useState<Record<string, number>>({});

  const getPrice = (plan: typeof plans[0]) => {
    return isYearly ? plan.yearlyPrice : plan.monthlyPrice;
  };

  const getSavings = (plan: typeof plans[0]) => {
    const yearlyTotal = plan.monthlyPrice * 12;
    const discountedYearly = plan.yearlyPrice * 12;
    return yearlyTotal - discountedYearly;
  };

  const handleGetStarted = (plan: typeof plans[0]) => {
    setSelectedPlan(plan.id);
    setSelectedPlanForAddOns(plan);
    setShowAddOnDialog(true);
    setAddonQuantities({});
  };

  const handleAddToCart = async () => {
    if (!selectedPlanForAddOns) return;

    const planPrice = getPrice(selectedPlanForAddOns);
    const interval = isYearly ? 'yearly' : 'monthly';

    // Add the plan
    await addToCart({
      id: selectedPlanForAddOns.id,
      name: `${selectedPlanForAddOns.name} Plan`,
      description: `${selectedPlanForAddOns.name} Plan (${isYearly ? 'Yearly' : 'Monthly'})`,
      price: planPrice,
      quantity: 1,
      type: 'plan',
      interval,
    });

    // Add selected add-ons
    for (const [addonId, quantity] of Object.entries(addonQuantities)) {
      if (quantity > 0) {
        const addon = addOns.find(a => a.id === addonId);
        if (addon) {
          const addonPrice = isYearly ? addon.yearlyPrice : addon.monthlyPrice;
          await addToCart({
            id: addonId,
            name: addon.name,
            description: addon.description,
            price: addonPrice,
            quantity,
            type: 'addon',
            interval,
          });
        }
      }
    }

    setShowAddOnDialog(false);
    navigate('/cart');
  };

  const handleContactSales = () => {
    showToast('Our sales team will contact you shortly!', 'success');
  };

  const updateAddonQuantity = (addonId: string, delta: number) => {
    setAddonQuantities(prev => ({
      ...prev,
      [addonId]: Math.max(0, (prev[addonId] || 0) + delta)
    }));
  };

  const getCompatibleAddons = (planId: string) => {
    return addOns.filter(addon => addon.compatible.includes(planId));
  };

  const calculateTotal = () => {
    if (!selectedPlanForAddOns) return 0;
    let total = getPrice(selectedPlanForAddOns);
    for (const [addonId, quantity] of Object.entries(addonQuantities)) {
      if (quantity > 0) {
        const addon = addOns.find(a => a.id === addonId);
        if (addon) {
          const addonPrice = isYearly ? addon.yearlyPrice : addon.monthlyPrice;
          total += addonPrice * quantity;
        }
      }
    }
    return total;
  };

  return (
    <TooltipProvider>
      <div className="min-h-screen bg-background">
        {/* Header */}
        <div className="bg-muted/50 border-b">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
            <div className="text-center">
              <h1 className="text-4xl font-bold mb-4">Simple, transparent pricing</h1>
              <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
                Choose the plan that fits your needs. All plans include a 14-day free trial.
                No credit card required.
              </p>
            </div>
          </div>
        </div>

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          {/* Billing Toggle */}
          <div className="flex items-center justify-center gap-4 mb-12">
            <Label 
              htmlFor="billing-toggle" 
              className={`text-sm ${!isYearly ? 'text-foreground' : 'text-muted-foreground'}`}
            >
              Monthly
            </Label>
            <Switch
              id="billing-toggle"
              checked={isYearly}
              onCheckedChange={setIsYearly}
            />
            <Label 
              htmlFor="billing-toggle"
              className={`text-sm ${isYearly ? 'text-foreground' : 'text-muted-foreground'}`}
            >
              Yearly
            </Label>
            {isYearly && (
              <Badge variant="secondary" className="ml-2">
                Save 20%
              </Badge>
            )}
          </div>

          {/* Plans Grid */}
          <div className="grid md:grid-cols-3 gap-8 mb-16">
            {plans.map((plan) => (
              <Card 
                key={plan.id}
                className={`relative ${plan.popular ? 'border-primary shadow-lg' : ''} ${
                  selectedPlan === plan.id ? 'ring-2 ring-primary' : ''
                }`}
              >
                {plan.popular && (
                  <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                    <Badge>Most Popular</Badge>
                  </div>
                )}
                <CardContent className="p-6">
                  <div className="flex items-center gap-3 mb-4">
                    <div className="w-10 h-10 bg-primary/10 rounded-lg flex items-center justify-center">
                      <plan.icon className="w-5 h-5 text-primary" />
                    </div>
                    <div>
                      <h3 className="text-xl font-semibold">{plan.name}</h3>
                      <p className="text-sm text-muted-foreground">{plan.description}</p>
                    </div>
                  </div>

                  <div className="mb-6">
                    <div className="flex items-baseline">
                      <span className="text-4xl font-bold">${getPrice(plan)}</span>
                      <span className="text-muted-foreground ml-2">/month</span>
                    </div>
                    {isYearly && (
                      <p className="text-sm text-green-600 mt-1">
                        Save ${getSavings(plan)}/year
                      </p>
                    )}
                  </div>

                  <ul className="space-y-3 mb-6">
                    {plan.features.map((feature, index) => (
                      <li key={index} className="flex items-center justify-between text-sm">
                        <div className="flex items-center">
                          {feature.included ? (
                            <Check className="w-4 h-4 text-green-500 mr-2" />
                          ) : (
                            <X className="w-4 h-4 text-muted-foreground mr-2" />
                          )}
                          <span className={feature.included ? '' : 'text-muted-foreground'}>
                            {feature.name}
                          </span>
                        </div>
                        {feature.value && (
                          <span className="text-muted-foreground">{feature.value}</span>
                        )}
                      </li>
                    ))}
                  </ul>

                  <Button 
                    className="w-full"
                    variant={plan.popular ? 'default' : 'outline'}
                    onClick={() => plan.id === 'enterprise' ? handleContactSales() : handleGetStarted(plan)}
                  >
                    {plan.id === 'enterprise' ? 'Contact Sales' : 'Get Started'}
                    <ArrowRight className="ml-2 w-4 h-4" />
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>

          {/* Add-ons Section */}
          <div className="mb-16">
            <h2 className="text-2xl font-bold text-center mb-8">Powerful Add-ons</h2>
            <p className="text-center text-muted-foreground mb-8">
              Enhance your plan with these optional add-ons
            </p>
            <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
              {addOns.map((addOn, index) => (
                <Card key={index} className="hover:shadow-md transition-shadow">
                  <CardContent className="p-6">
                    <h3 className="font-semibold mb-1">{addOn.name}</h3>
                    <p className="text-sm text-muted-foreground mb-4">
                      {addOn.description}
                    </p>
                    <div className="flex items-baseline mb-4">
                      <span className="text-2xl font-bold">${isYearly ? addOn.yearlyPrice : addOn.monthlyPrice}</span>
                      <span className="text-sm text-muted-foreground ml-1">
                        /{addOn.unit}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-muted-foreground">Compatible with:</span>
                      {addOn.compatible.map((plan) => (
                        <Tooltip key={plan}>
                          <TooltipTrigger>
                            <Badge variant="outline" className="text-xs capitalize">
                              {plan}
                            </Badge>
                          </TooltipTrigger>
                          <TooltipContent>
                            <p>Compatible with {plan} plan</p>
                          </TooltipContent>
                        </Tooltip>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>

          {/* Comparison Table */}
          <div className="mb-16">
            <h2 className="text-2xl font-bold text-center mb-8">Compare Plans</h2>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b">
                    <th className="text-left py-4 px-4 font-semibold">Feature</th>
                    {plans.map((plan) => (
                      <th key={plan.id} className="text-center py-4 px-4 font-semibold">
                        {plan.name}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {plans[0].features.map((feature, index) => (
                    <tr key={index} className="border-b">
                      <td className="py-4 px-4">
                        <div className="flex items-center">
                          {feature.name}
                          <Tooltip>
                            <TooltipTrigger>
                              <HelpCircle className="w-4 h-4 ml-2 text-muted-foreground" />
                            </TooltipTrigger>
                            <TooltipContent>
                              <p>Learn more about {feature.name}</p>
                            </TooltipContent>
                          </Tooltip>
                        </div>
                      </td>
                      {plans.map((plan) => (
                        <td key={plan.id} className="text-center py-4 px-4">
                          {plan.features[index].included ? (
                            <div className="flex flex-col items-center">
                              <Check className="w-5 h-5 text-green-500" />
                              {plan.features[index].value && (
                                <span className="text-sm text-muted-foreground mt-1">
                                  {plan.features[index].value}
                                </span>
                              )}
                            </div>
                          ) : (
                            <X className="w-5 h-5 text-muted-foreground mx-auto" />
                          )}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* FAQ Section */}
          <div className="max-w-3xl mx-auto">
            <h2 className="text-2xl font-bold text-center mb-8">Frequently Asked Questions</h2>
            <div className="space-y-4">
              {[
                {
                  q: 'Can I change plans at any time?',
                  a: 'Yes, you can upgrade or downgrade your plan at any time. Changes take effect immediately, and we\'ll prorate any differences.',
                },
                {
                  q: 'What happens after my free trial?',
                  a: 'After your 14-day trial, you\'ll need to add a payment method to continue using the service. We\'ll send you a reminder before the trial ends.',
                },
                {
                  q: 'Do you offer refunds?',
                  a: 'Yes, we offer a 30-day money-back guarantee for all paid plans. Contact our support team to request a refund.',
                },
                {
                  q: 'Can I cancel my subscription?',
                  a: 'You can cancel your subscription at any time from your account settings. Your access will continue until the end of your billing period.',
                },
              ].map((faq, index) => (
                <Card key={index}>
                  <CardContent className="p-6">
                    <h3 className="font-semibold mb-2">{faq.q}</h3>
                    <p className="text-muted-foreground">{faq.a}</p>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>

          {/* CTA */}
          <div className="text-center mt-16">
            <p className="text-muted-foreground mb-4">
              Still have questions? We're here to help.
            </p>
            <Button variant="outline" size="lg" onClick={handleContactSales}>
              Contact Sales
            </Button>
          </div>
        </div>

        {/* Add-on Selection Dialog */}
        <Dialog open={showAddOnDialog} onOpenChange={setShowAddOnDialog}>
          <DialogContent className="max-w-lg">
            <DialogHeader>
              <DialogTitle>Customize Your {selectedPlanForAddOns?.name} Plan</DialogTitle>
              <DialogDescription>
                Add optional features to enhance your subscription
              </DialogDescription>
            </DialogHeader>
            
            <div className="space-y-4 py-4">
              <div className="bg-muted p-4 rounded-lg">
                <div className="flex justify-between items-center">
                  <span className="font-medium">{selectedPlanForAddOns?.name} Plan</span>
                  <span className="font-bold">${selectedPlanForAddOns ? getPrice(selectedPlanForAddOns) : 0}/mo</span>
                </div>
                <span className="text-sm text-muted-foreground">
                  Billed {isYearly ? 'yearly' : 'monthly'}
                </span>
              </div>

              {selectedPlanForAddOns && getCompatibleAddons(selectedPlanForAddOns.id).length > 0 && (
                <div className="space-y-3">
                  <h4 className="font-medium text-sm">Available Add-ons:</h4>
                  {getCompatibleAddons(selectedPlanForAddOns.id).map((addon) => (
                    <div key={addon.id} className="flex items-center justify-between p-3 border rounded-lg">
                      <div>
                        <p className="font-medium">{addon.name}</p>
                        <p className="text-sm text-muted-foreground">{addon.description}</p>
                        <p className="text-sm font-medium text-primary">
                          ${isYearly ? addon.yearlyPrice : addon.monthlyPrice}/{addon.unit}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <Button
                          variant="outline"
                          size="icon"
                          className="h-8 w-8"
                          onClick={() => updateAddonQuantity(addon.id, -1)}
                        >
                          <Minus className="w-4 h-4" />
                        </Button>
                        <span className="w-8 text-center font-medium">
                          {addonQuantities[addon.id] || 0}
                        </span>
                        <Button
                          variant="outline"
                          size="icon"
                          className="h-8 w-8"
                          onClick={() => updateAddonQuantity(addon.id, 1)}
                        >
                          <Plus className="w-4 h-4" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div className="border-t pt-4">
                <div className="flex justify-between items-center mb-4">
                  <span className="font-semibold">Total per month:</span>
                  <span className="text-2xl font-bold">${calculateTotal()}</span>
                </div>
                <div className="flex gap-3">
                  <Button variant="outline" className="flex-1" onClick={() => setShowAddOnDialog(false)}>
                    Cancel
                  </Button>
                  <Button className="flex-1" onClick={handleAddToCart}>
                    <ShoppingCart className="w-4 h-4 mr-2" />
                    Add to Cart
                  </Button>
                </div>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </TooltipProvider>
  );
}
