import { useState, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { motion, AnimatePresence } from "framer-motion";
import { useNavigate } from "react-router-dom";
import { getBaseUrl } from "@/lib/platform";
import { 
  ArrowLeft, 
  ArrowRight, 
  Sparkles, 
  PartyPopper, 
  Cake, 
  Plane, 
  Users,
  Calendar,
  Check,
  Copy,
  Share2,
  MessageCircle,
  Crown,
  LogIn
} from "lucide-react";
import { AnimatedBackground } from "@/components/ui/AnimatedBackground";
import { GlassCard } from "@/components/ui/GlassCard";
import { GradientButton } from "@/components/ui/GradientButton";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { toast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { TemplateSelector } from "@/components/create-event/TemplateSelector";
import { type EventTemplate } from "@/lib/event-templates";
import { cn } from "@/lib/utils";
import { useAuthContext } from "@/components/auth/auth-context";
import { useFeatureFlag } from "@/hooks/useFeatureFlag";
import { EventQuestionsStep, type QuestionsOptions } from "@/components/survey/EventQuestionsStep";
import { defaultQuestionsOptions, questionsOptionsToSettings } from "@/components/survey/event-question-options";
import {
  questionConfigForEventType,
  DEFAULT_QUESTION_CONFIG,
  type QuestionConfigs,
  type CustomQuestion,
} from "@/lib/survey-config";
import { savePendingClaim } from "@/lib/guest-claim";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface EventFormData {
  event_type: string;
  name: string;
  honoree_name: string;
  event_date: string;
  description: string;
  organizer_name: string;
  organizer_email: string;
  participants: string[];
  no_gos: string[];
  focus_points: string[];
  template_id?: string;
  custom_template?: object;
  question_config: QuestionConfigs;
  custom_questions: CustomQuestion[];
  options: QuestionsOptions;
}

const eventTypes = [
  { value: "bachelor", labelKey: "createEvent.types.bachelor", icon: PartyPopper, emoji: "🎉" },
  { value: "bachelorette", labelKey: "createEvent.types.bachelorette", icon: Sparkles, emoji: "💅" },
  { value: "birthday", labelKey: "createEvent.types.birthday", icon: Cake, emoji: "🎂" },
  { value: "trip", labelKey: "createEvent.types.trip", icon: Plane, emoji: "✈️" },
  { value: "other", labelKey: "createEvent.types.other", icon: Users, emoji: "🎊" },
  { value: "wedding", labelKey: "createEvent.types.wedding", icon: Sparkles, emoji: "💍" },
  { value: "corporate", labelKey: "createEvent.types.corporate", icon: Users, emoji: "🏢" },
  { value: "family", labelKey: "createEvent.types.family", icon: PartyPopper, emoji: "🎈" },
  { value: "anniversary", labelKey: "createEvent.types.anniversary", icon: Crown, emoji: "🥂" },
  { value: "babyshower", labelKey: "createEvent.types.babyshower", icon: Sparkles, emoji: "🍼" },
  { value: "graduation", labelKey: "createEvent.types.graduation", icon: Calendar, emoji: "🎓" },
];

// No hardcoded defaults - use empty arrays so backend/InfoCard will use localized translations

const CreateEvent = () => {
  const { t, i18n } = useTranslation();
  const { enabled: formStudioOff } = useFeatureFlag("form_studio_off");
  const navigate = useNavigate();
  const { isAuthenticated, isPremium, isLoading: authLoading } = useAuthContext();
  const [step, setStep] = useState(1);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showLoginPrompt, setShowLoginPrompt] = useState(false);
  const [createdEvent, setCreatedEvent] = useState<{
    slug: string;
    access_code: string;
    share_link: string;
  } | null>(null);
  const [copied, setCopied] = useState(false);

  // Show login prompt when on step 1 and not authenticated
  useEffect(() => {
    if (!authLoading && !isAuthenticated && step === 1) {
      setShowLoginPrompt(true);
    }
  }, [authLoading, isAuthenticated, step]);

  const [formData, setFormData] = useState<EventFormData>({
    event_type: "",
    name: "",
    honoree_name: "",
    event_date: "",
    description: "",
    organizer_name: "",
    organizer_email: "",
    participants: [],
    no_gos: [], // Empty = use localized defaults from translations
    focus_points: [], // Empty = use localized defaults from translations
    template_id: undefined,
    custom_template: undefined,
    question_config: DEFAULT_QUESTION_CONFIG,
    custom_questions: [],
    options: defaultQuestionsOptions(),
  });

  const [participantInput, setParticipantInput] = useState("");

  // Total steps: 1=Type, 2=Template, 3=Details, 4=Participants, 5=Summary, 6=Success
  const totalSteps = 5;

  const updateFormData = (field: keyof EventFormData, value: unknown) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const addParticipant = () => {
    if (participantInput.trim()) {
      updateFormData("participants", [...formData.participants, participantInput.trim()]);
      setParticipantInput("");
    }
  };

  const removeParticipant = (index: number) => {
    updateFormData(
      "participants",
      formData.participants.filter((_, i) => i !== index)
    );
  };

  const canProceed = () => {
    switch (step) {
      case 1:
        return !!formData.event_type;
      case 2:
        // Template step - always can proceed (template is optional)
        return true;
      case 3:
        return !!formData.name && !!formData.honoree_name && !!formData.organizer_name;
      case 4:
        return true;
      case 5:
        return true;
      default:
        return false;
    }
  };

  const handleSelectTemplate = (template: EventTemplate | null, customConfig?: object) => {
    if (template) {
      setFormData((prev) => ({ 
        ...prev, 
        template_id: template.id,
        custom_template: undefined,
      }));
    } else if (customConfig) {
      // Extract no_gos and focus_points from AI-generated template if present
      const config = customConfig as { no_gos?: string[]; focus_points?: string[] };
      setFormData((prev) => ({ 
        ...prev, 
        template_id: undefined,
        custom_template: customConfig,
        no_gos: config.no_gos && config.no_gos.length > 0 ? config.no_gos : prev.no_gos,
        focus_points: config.focus_points && config.focus_points.length > 0 ? config.focus_points : prev.focus_points,
      }));
    }
    setStep(3);
  };

  const handleSkipTemplate = () => {
    setFormData((prev) => ({ 
      ...prev, 
      template_id: 'flexible',
      custom_template: undefined,
    }));
    setStep(3);
  };

  const handleSubmit = async () => {
    setIsSubmitting(true);
    try {
      const { data, error } = await supabase.functions.invoke("create-event", {
        body: {
          name: formData.name,
          honoree_name: formData.honoree_name,
          event_type: formData.event_type,
          event_date: formData.event_date || null,
          description: formData.description || null,
          organizer_name: formData.organizer_name,
          organizer_email: formData.organizer_email || null,
          participants: formData.participants.map((name) => ({ name })),
          no_gos: formData.no_gos,
          focus_points: formData.focus_points,
          template_id: formData.template_id,
          custom_template: formData.custom_template,
        },
      });

      if (error) throw error;

      if (data?.success) {
        // Guests pick questions inline — persist them so the public form matches.
        if (!isAuthenticated && data.event?.id) {
          try {
            await supabase.functions.invoke("update-event-settings", {
              body: {
                event_id: data.event.id,
                // Guest has no JWT yet — authorize via the organizer token.
                organizer_token: data.organizer_token,
                settings: {
                  question_config: formData.question_config,
                  custom_questions: formData.custom_questions,
                  ...questionsOptionsToSettings(formData.options),
                },
              },
            });
          } catch (e) {
            console.warn("Could not persist question config:", e);
          }
          savePendingClaim({ slug: data.event.slug, token: data.organizer_token });
        }
        setCreatedEvent({
          slug: data.event.slug,
          access_code: data.event.access_code,
          share_link: data.share_link || `${getBaseUrl()}/e/${data.event.slug}`,
        });
        setStep(6);
        toast({
          title: t('createEvent.success.title'),
          description: t('createEvent.success.description'),
        });
      } else {
        throw new Error(data?.error || "Failed to create event");
      }
    } catch (error) {
      console.error("Error creating event:", error);
      toast({
        title: t('common.error'),
        description: t('createEvent.error.failed'),
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const copyToClipboard = async (text: string) => {
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
    toast({ title: t('common.copied'), description: t('createEvent.success.linkCopied') });
  };

  const shareWhatsApp = () => {
    const text = t('createEvent.success.whatsappMessage', {
      name: formData.name,
      honoree: formData.honoree_name,
      link: createdEvent?.share_link,
      code: createdEvent?.access_code,
    });
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank");
  };

  const renderStep = () => {
    switch (step) {
      case 1:
        return (
          <motion.div
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            className="space-y-6"
          >
            <div className="text-center mb-8">
              <h2 className="font-display text-2xl md:text-3xl font-bold mb-2">
                {t('createEvent.step1.title')}
              </h2>
              <p className="text-muted-foreground">
                {t('createEvent.step1.subtitle')}
              </p>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
              {eventTypes.map((type) => (
                <button
                  type="button"
                  key={type.value}
                  aria-pressed={formData.event_type === type.value}
                  className={`glass-card min-w-0 px-3 py-6 cursor-pointer transition-colors duration-200 hover:bg-primary/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring ${
                    formData.event_type === type.value
                      ? "ring-2 ring-primary bg-primary/10"
                      : ""
                  }`}
                  onClick={() => {
                    setFormData((prev) => ({ ...prev, event_type: type.value, question_config: questionConfigForEventType(type.value) }));
                    // Auto-advance to template selection
                    setTimeout(() => setStep(2), 300);
                  }}
                >
                  <span aria-hidden="true" className="text-4xl mb-3 block">{type.emoji}</span>
                  <span lang={i18n.language} className="block text-center text-sm font-medium hyphens-auto [overflow-wrap:anywhere]">
                    {t(type.labelKey)}
                  </span>
                </button>
              ))}
            </div>
          </motion.div>
        );

      case 2:
        return (
          <TemplateSelector
            eventType={formData.event_type}
            onSelectTemplate={handleSelectTemplate}
            onSkip={handleSkipTemplate}
          />
        );

      case 3:
        return (
          <motion.div
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            className="space-y-6"
          >
            <div className="text-center mb-8">
              <h2 className="font-display text-2xl md:text-3xl font-bold mb-2">
                {t('createEvent.step2.title')}
              </h2>
              <p className="text-muted-foreground">
                {t('createEvent.step2.subtitle')}
              </p>
            </div>

            <div className="space-y-4">
              <div>
                <Label htmlFor="honoree_name">{t('createEvent.step2.honoreeName')}</Label>
                <Input
                  id="honoree_name"
                  placeholder={t(`createEvent.step2.placeholders.${formData.event_type || 'other'}.honoreeName`)}
                  value={formData.honoree_name}
                  onChange={(e) => updateFormData("honoree_name", e.target.value)}
                  className="bg-background/50 border-border/50"
                />
              </div>

              <div>
                <Label htmlFor="name">{t('createEvent.step2.eventName')}</Label>
                <Input
                  id="name"
                  placeholder={t(`createEvent.step2.placeholders.${formData.event_type || 'other'}.eventName`)}
                  value={formData.name}
                  onChange={(e) => updateFormData("name", e.target.value)}
                  className="bg-background/50 border-border/50"
                />
              </div>

              <div>
                <Label htmlFor="event_date">{t('createEvent.step2.eventDate')}</Label>
                <Input
                  id="event_date"
                  type="date"
                  value={formData.event_date}
                  onChange={(e) => updateFormData("event_date", e.target.value)}
                  className="bg-background/50 border-border/50"
                />
              </div>

              <div>
                <Label htmlFor="organizer_name">{t('createEvent.step2.organizerName')}</Label>
                <Input
                  id="organizer_name"
                  placeholder={t('createEvent.step2.organizerNamePlaceholder')}
                  value={formData.organizer_name}
                  onChange={(e) => updateFormData("organizer_name", e.target.value)}
                  className="bg-background/50 border-border/50"
                />
              </div>

              <div>
                <Label htmlFor="organizer_email">{t('createEvent.step2.organizerEmail')}</Label>
                <Input
                  id="organizer_email"
                  type="email"
                  placeholder={t('createEvent.step2.organizerEmailPlaceholder')}
                  value={formData.organizer_email}
                  onChange={(e) => updateFormData("organizer_email", e.target.value)}
                  className="bg-background/50 border-border/50"
                />
              </div>
            </div>
          </motion.div>
        );

      case 5:
        return (
          <motion.div
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            className="space-y-6"
          >
            <div className="text-center mb-8">
              <h2 className="font-display text-2xl md:text-3xl font-bold mb-2">
                {t('createEvent.step3.title')}
              </h2>
              <p className="text-muted-foreground">
                {t('createEvent.step3.subtitle')}
              </p>
            </div>

            <div className="flex gap-2">
              <Input
                placeholder={t('createEvent.step3.namePlaceholder')}
                value={participantInput}
                onChange={(e) => setParticipantInput(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && addParticipant()}
                className="bg-background/50 border-border/50"
              />
              <GradientButton onClick={addParticipant} size="sm">
                {t('common.add')}
              </GradientButton>
            </div>

            <div className="flex flex-wrap gap-2">
              {formData.participants.map((name, index) => (
                <motion.div
                  key={index}
                  initial={{ opacity: 0, scale: 0.8 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-primary/20 border border-primary/30"
                >
                  <span className="text-sm">{name}</span>
                  <button
                    onClick={() => removeParticipant(index)}
                    className="text-muted-foreground hover:text-foreground"
                  >
                    ×
                  </button>
                </motion.div>
              ))}
            </div>

            {formData.participants.length === 0 && (
              <p className="text-center text-muted-foreground text-sm">
                {t('createEvent.step3.noParticipants')}
              </p>
            )}

            {/* Guests pick their survey questions inline (logged-in users do it in the dashboard) */}
            {!isAuthenticated && (
              <div className="pt-4 mt-2 border-t border-border/40">
                <EventQuestionsStep
                  value={{ question_config: formData.question_config, custom_questions: formData.custom_questions, options: formData.options }}
                  onChange={(v) => setFormData((prev) => ({ ...prev, question_config: v.question_config, custom_questions: v.custom_questions, options: v.options }))}
                  eventType={formData.event_type}
                  formStudioOff={formStudioOff}
                />
              </div>
            )}
          </motion.div>
        );

      case 4:
        return (
          <motion.div
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            className="space-y-6"
          >
            <div className="text-center mb-8">
              <h2 className="font-display text-2xl md:text-3xl font-bold mb-2">
                {t('createEvent.step4.title')}
              </h2>
              <p className="text-muted-foreground">
                {t('createEvent.step4.subtitle')}
              </p>
            </div>

            <GlassCard className="p-6 space-y-4">
              <div className="flex items-center gap-3">
                <span className="text-3xl">
                  {eventTypes.find((type) => type.value === formData.event_type)?.emoji}
                </span>
                <div>
                  <h3 className="font-bold text-lg">{formData.name}</h3>
                  <p className="text-muted-foreground">{t('createEvent.step4.forHonoree', { name: formData.honoree_name })}</p>
                </div>
              </div>

              {formData.event_date && (
                <div className="flex items-center gap-2 text-muted-foreground">
                  <Calendar className="w-4 h-4" />
                  <span>{new Date(formData.event_date).toLocaleDateString()}</span>
                </div>
              )}

              <div className="flex items-center gap-2 text-muted-foreground">
                <Users className="w-4 h-4" />
                <span>
                  {t('createEvent.step4.participantCount', { count: formData.participants.length + 1 })}
                </span>
              </div>

              <div className="text-sm text-muted-foreground">
                {t('createEvent.step4.organizedBy', { name: formData.organizer_name })}
              </div>
            </GlassCard>

            <Textarea
              placeholder={t('createEvent.step4.descriptionPlaceholder')}
              value={formData.description}
              onChange={(e) => updateFormData("description", e.target.value)}
              className="bg-background/50 border-border/50 min-h-[100px]"
            />
          </motion.div>
        );

      case 6:
        return (
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="text-center space-y-8"
          >
            <motion.div
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ type: "spring", delay: 0.2 }}
              className="w-20 h-20 mx-auto rounded-full bg-gradient-primary flex items-center justify-center"
            >
              <Check className="w-10 h-10 text-primary-foreground" />
            </motion.div>

            <div>
              <h2 className="font-display text-2xl md:text-3xl font-bold mb-2">
                {t('createEvent.success.title')}
              </h2>
              <p className="text-muted-foreground">
                {t('createEvent.success.shareMessage')}
              </p>
            </div>

            <GlassCard className="p-6 space-y-4">
              <div>
                <Label className="text-muted-foreground text-sm">{t('createEvent.success.accessCode')}</Label>
                <div className="flex items-center justify-center gap-2 mt-2">
                  <span className="font-mono text-3xl font-bold tracking-wider text-gradient-primary">
                    {createdEvent?.access_code}
                  </span>
                </div>
              </div>

              <div className="pt-4 border-t border-border/50">
                <Label className="text-muted-foreground text-sm">{t('createEvent.success.shareLink')}</Label>
                <div className="flex items-center gap-2 mt-2">
                  <Input
                    readOnly
                    value={createdEvent?.share_link}
                    className="bg-background/30 text-sm"
                  />
                  <GradientButton
                    size="sm"
                    onClick={() => copyToClipboard(createdEvent?.share_link || "")}
                    icon={copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                  >
                    {copied ? t('common.copied') : t('common.copy')}
                  </GradientButton>
                </div>
              </div>
            </GlassCard>

            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <GradientButton onClick={shareWhatsApp} icon={<MessageCircle className="w-5 h-5" />}>
                {t('createEvent.success.shareWhatsApp')}
              </GradientButton>
              <GradientButton
                variant="outline"
                onClick={() => navigate(`/e/${createdEvent?.slug}/dashboard`)}
                icon={<ArrowRight className="w-5 h-5" />}
              >
                {t('createEvent.success.goToDashboard')}
              </GradientButton>
            </div>
          </motion.div>
        );

      default:
        return null;
    }
  };

  return (
    <AnimatedBackground>
      <div className="min-h-screen flex flex-col">
        {/* Login Prompt Dialog */}
        <Dialog open={showLoginPrompt} onOpenChange={setShowLoginPrompt}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <LogIn className="w-5 h-5 text-primary" />
                {t('createEvent.loginPrompt.title')}
              </DialogTitle>
              <DialogDescription>
                {t('createEvent.loginPrompt.description')}
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <ul className="text-sm text-muted-foreground space-y-2">
                <li className="flex items-center gap-2">
                  <Check className="w-4 h-4 text-primary" />
                  {t('createEvent.loginPrompt.benefit1')}
                </li>
                <li className="flex items-center gap-2">
                  <Check className="w-4 h-4 text-primary" />
                  {t('createEvent.loginPrompt.benefit2')}
                </li>
                <li className="flex items-center gap-2">
                  <Crown className="w-4 h-4 text-primary" />
                  {t('createEvent.loginPrompt.benefit3')}
                </li>
              </ul>
              <div className="flex flex-col sm:flex-row gap-2 pt-2">
                <GradientButton 
                  onClick={() => navigate("/auth?redirect=/create")}
                  icon={<LogIn className="w-4 h-4" />}
                  className="flex-1"
                >
                  {t('auth.login')}
                </GradientButton>
                <Button 
                  variant="outline" 
                  onClick={() => setShowLoginPrompt(false)}
                  className="flex-1"
                >
                  {t('createEvent.loginPrompt.continueAnyway')}
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>

        {/* Header */}
        <header className="p-4 flex flex-wrap items-center justify-between gap-2">
          <button
            onClick={() => (step > 1 && step < 6 ? setStep(step - 1) : navigate("/"))}
            className="flex min-h-12 items-center gap-2 text-muted-foreground hover:text-foreground transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
            <span>{step > 1 && step < 6 ? t('common.back') : t('common.home')}</span>
          </button>

          <div className="flex items-center gap-2 sm:gap-3">
            {isPremium && (
              <div className="flex items-center gap-1 px-2 py-1 rounded-full bg-card text-foreground border border-border">
                <Crown className="w-4 h-4 text-primary" />
                <span className="text-xs font-medium">Premium</span>
              </div>
            )}
            {step < 6 && (
              <div className="flex items-center gap-1 sm:gap-2">
                {Array.from({ length: totalSteps }).map((_, i) => (
                  <div
                    key={i}
                    className={`h-2 rounded-full transition-all duration-300 ${
                      i + 1 <= step
                        ? "w-8 bg-gradient-primary"
                        : "w-2 bg-muted-foreground/30"
                    }`}
                  />
                ))}
              </div>
            )}
          </div>
        </header>

        {/* Content */}
        <main className="flex-1 flex items-center justify-center px-4 py-8">
          <div className={cn(
            "w-full",
            step === 2 ? "max-w-5xl" : "max-w-lg"
          )}>
            <AnimatePresence mode="wait">{renderStep()}</AnimatePresence>

            {/* Navigation - hide for step 2 (template selector has its own nav) */}
            {step < 6 && step !== 2 && (
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="flex justify-end mt-8"
              >
                {step < 5 ? (
                  <GradientButton
                    onClick={() => setStep(step + 1)}
                    disabled={!canProceed()}
                    icon={<ArrowRight className="w-5 h-5" />}
                  >
                    {t('common.next')}
                  </GradientButton>
                ) : (
                  <GradientButton
                    onClick={handleSubmit}
                    disabled={!canProceed() || isSubmitting}
                    loading={isSubmitting}
                    icon={<Sparkles className="w-5 h-5" />}
                  >
                    {t('createEvent.submit')}
                  </GradientButton>
                )}
              </motion.div>
            )}
          </div>
        </main>
      </div>
    </AnimatedBackground>
  );
};

export default CreateEvent;
