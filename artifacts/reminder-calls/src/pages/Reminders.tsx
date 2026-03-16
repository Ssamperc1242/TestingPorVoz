import { useState } from "react";
import { 
  useListReminders, 
  useListContacts,
  useCreateReminder, 
  useUpdateReminder, 
  useDeleteReminder,
  useTriggerCall,
  getListRemindersQueryKey,
  getListCallsQueryKey
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { format } from "date-fns";
import { Clock, Plus, Edit2, Trash2, PhoneCall, Calendar as CalendarIcon, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

const reminderSchema = z.object({
  contactId: z.coerce.number().min(1, "Contact is required"),
  title: z.string().min(1, "Title is required"),
  message: z.string().min(1, "Message is required"),
  scheduledAt: z.string().min(1, "Date and time is required"),
});

type ReminderFormData = z.infer<typeof reminderSchema>;

const statusColors: Record<string, string> = {
  pending: "bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-900/30 dark:text-amber-400",
  called: "bg-green-100 text-green-800 border-green-200 dark:bg-green-900/30 dark:text-green-400",
  failed: "bg-red-100 text-red-800 border-red-200 dark:bg-red-900/30 dark:text-red-400",
  cancelled: "bg-slate-100 text-slate-800 border-slate-200 dark:bg-slate-800 dark:text-slate-300",
};

export default function Reminders() {
  const { data: reminders, isLoading: loadingReminders } = useListReminders();
  const { data: contacts } = useListContacts();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);

  const { register, handleSubmit, reset, formState: { errors } } = useForm<ReminderFormData>({
    resolver: zodResolver(reminderSchema),
  });

  const openDialog = (reminder?: any) => {
    if (reminder) {
      setEditingId(reminder.id);
      const formattedDate = reminder.scheduledAt 
        ? new Date(reminder.scheduledAt).toISOString().slice(0, 16) 
        : "";
      reset({ 
        contactId: reminder.contactId, 
        title: reminder.title, 
        message: reminder.message,
        scheduledAt: formattedDate
      });
    } else {
      setEditingId(null);
      reset({ 
        contactId: contacts?.[0]?.id || 0, 
        title: "", 
        message: "",
        scheduledAt: new Date(Date.now() + 3600000).toISOString().slice(0, 16)
      });
    }
    setIsDialogOpen(true);
  };

  const createMutation = useCreateReminder({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListRemindersQueryKey() });
        toast({ title: "Success", description: "Reminder scheduled." });
        setIsDialogOpen(false);
      }
    }
  });

  const updateMutation = useUpdateReminder({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListRemindersQueryKey() });
        toast({ title: "Success", description: "Reminder updated." });
        setIsDialogOpen(false);
      }
    }
  });

  const deleteMutation = useDeleteReminder({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListRemindersQueryKey() });
        toast({ title: "Success", description: "Reminder deleted." });
      }
    }
  });

  const callMutation = useTriggerCall({
    mutation: {
      onSuccess: (res) => {
        queryClient.invalidateQueries({ queryKey: getListRemindersQueryKey() });
        queryClient.invalidateQueries({ queryKey: getListCallsQueryKey() });
        toast({ title: "Call Initiated", description: res.message });
      },
      onError: (err) => {
        toast({ title: "Call Failed", description: err.message || "Unknown error", variant: "destructive" });
      }
    }
  });

  const onSubmit = (data: ReminderFormData) => {
    const payload = {
      ...data,
      scheduledAt: new Date(data.scheduledAt).toISOString()
    };

    if (editingId) {
      updateMutation.mutate({ id: editingId, data: payload });
    } else {
      createMutation.mutate({ data: payload });
    }
  };

  const isPending = createMutation.isPending || updateMutation.isPending;

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-foreground font-display">Reminders</h1>
          <p className="text-muted-foreground mt-1">Schedule AI-powered voice calls.</p>
        </div>
        <Button 
          onClick={() => openDialog()}
          className="bg-gradient-to-r from-primary to-primary/90 text-primary-foreground shadow-lg shadow-primary/25 hover:shadow-xl hover:-translate-y-0.5 transition-all duration-200"
        >
          <Plus className="h-5 w-5 mr-2" />
          New Reminder
        </Button>
      </div>

      <Card className="border-border/50 shadow-lg shadow-black/5 bg-card/60 backdrop-blur-xl overflow-hidden">
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="text-xs uppercase bg-secondary/50 text-muted-foreground font-semibold">
                <tr>
                  <th className="px-6 py-4">Status</th>
                  <th className="px-6 py-4">Scheduled For</th>
                  <th className="px-6 py-4">Contact</th>
                  <th className="px-6 py-4">Title</th>
                  <th className="px-6 py-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/50">
                {loadingReminders ? (
                  <tr>
                    <td colSpan={5} className="px-6 py-12 text-center text-muted-foreground font-medium">
                      Loading reminders...
                    </td>
                  </tr>
                ) : reminders?.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-6 py-16 text-center text-muted-foreground">
                      <Clock className="h-12 w-12 mx-auto mb-4 opacity-20" />
                      <p className="font-medium text-lg">No reminders found</p>
                      <p className="text-sm mt-1">Schedule your first automated call to get started.</p>
                    </td>
                  </tr>
                ) : (
                  reminders?.map((reminder) => (
                    <tr key={reminder.id} className="hover:bg-muted/50 transition-colors group">
                      <td className="px-6 py-4">
                        <span className={`px-2.5 py-1 text-xs font-semibold rounded-full border ${statusColors[reminder.status] || statusColors.pending}`}>
                          {reminder.status.toUpperCase()}
                        </span>
                      </td>
                      <td className="px-6 py-4 font-medium text-foreground whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <CalendarIcon className="h-4 w-4 text-primary/70" />
                          {format(new Date(reminder.scheduledAt), "MMM d, yyyy h:mm a")}
                        </div>
                      </td>
                      <td className="px-6 py-4 text-muted-foreground font-medium">
                        {reminder.contactName || "Unknown"}
                      </td>
                      <td className="px-6 py-4 font-semibold text-foreground max-w-[200px] truncate">
                        {reminder.title}
                      </td>
                      <td className="px-6 py-4 text-right">
                        <div className="flex items-center justify-end gap-2">
                          {(reminder.status === "pending" || reminder.status === "failed") && (
                            <Button 
                              variant="outline" 
                              size="sm" 
                              onClick={() => callMutation.mutate({ id: reminder.id })}
                              disabled={callMutation.isPending}
                              className="mr-2 border-primary/20 text-primary hover:bg-primary/10 transition-colors"
                            >
                              <PhoneCall className="h-3.5 w-3.5 mr-1.5" />
                              Call Now
                            </Button>
                          )}
                          <div className="opacity-0 group-hover:opacity-100 transition-opacity flex items-center">
                            <Button variant="ghost" size="icon" onClick={() => openDialog(reminder)} className="hover:bg-primary/10 hover:text-primary">
                              <Edit2 className="h-4 w-4" />
                            </Button>
                            <Button variant="ghost" size="icon" onClick={() => {
                              if (confirm("Are you sure you want to delete this reminder?")) {
                                deleteMutation.mutate({ id: reminder.id });
                              }
                            }} className="hover:bg-destructive/10 hover:text-destructive">
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="sm:max-w-lg border-border/50 shadow-2xl">
          <DialogHeader>
            <DialogTitle className="font-display text-xl">{editingId ? "Edit Reminder" : "Schedule Call Reminder"}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 py-4">
            
            <div className="space-y-2">
              <Label htmlFor="contactId">Select Contact</Label>
              <div className="relative">
                <select 
                  id="contactId"
                  {...register("contactId")}
                  className="flex h-10 w-full appearance-none rounded-xl border border-input bg-background/50 px-3 py-2 text-sm ring-offset-background focus:outline-none focus:ring-4 focus:ring-primary/20 focus:border-primary transition-all disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <option value="">-- Choose a contact --</option>
                  {contacts?.map(c => (
                    <option key={c.id} value={c.id}>{c.name} ({c.phone})</option>
                  ))}
                </select>
                <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-2 text-muted-foreground">
                  <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7"></path></svg>
                </div>
              </div>
              {errors.contactId && <p className="text-xs text-destructive font-medium">{errors.contactId.message}</p>}
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="title">Reminder Title</Label>
                <Input 
                  id="title" 
                  placeholder="Appointment Reminder" 
                  {...register("title")} 
                  className="bg-background/50 focus-visible:ring-primary/20 focus-visible:ring-4 rounded-xl"
                />
                {errors.title && <p className="text-xs text-destructive font-medium">{errors.title.message}</p>}
              </div>

              <div className="space-y-2">
                <Label htmlFor="scheduledAt">Date & Time</Label>
                <Input 
                  id="scheduledAt" 
                  type="datetime-local"
                  {...register("scheduledAt")} 
                  className="bg-background/50 focus-visible:ring-primary/20 focus-visible:ring-4 rounded-xl"
                />
                {errors.scheduledAt && <p className="text-xs text-destructive font-medium">{errors.scheduledAt.message}</p>}
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="message">AI Instructions / Script</Label>
              <Textarea 
                id="message" 
                placeholder="Hi [Name], this is a reminder for your appointment tomorrow at 10 AM. Please confirm if you can make it..." 
                {...register("message")}
                className="bg-background/50 focus-visible:ring-primary/20 focus-visible:ring-4 resize-none h-32 rounded-xl"
              />
              <p className="text-xs text-muted-foreground flex items-center gap-1 mt-1">
                <AlertCircle className="h-3 w-3" />
                The Gemini AI will use this message as context to speak with the patient.
              </p>
              {errors.message && <p className="text-xs text-destructive font-medium">{errors.message.message}</p>}
            </div>

            <DialogFooter className="pt-4">
              <Button type="button" variant="outline" onClick={() => setIsDialogOpen(false)} className="rounded-xl">Cancel</Button>
              <Button type="submit" disabled={isPending} className="bg-primary hover:bg-primary/90 text-white shadow-md rounded-xl">
                {isPending ? "Saving..." : "Schedule Call"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
