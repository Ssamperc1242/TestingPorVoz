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
  contactId: z.coerce.number({ invalid_type_error: "Selecciona un contacto" }).min(1, "Debes seleccionar un contacto"),
  title: z.string().min(1, "El título es obligatorio"),
  message: z.string().min(1, "El mensaje es obligatorio"),
  scheduledAt: z.string().min(1, "La fecha y hora son obligatorias"),
});

type ReminderFormData = z.infer<typeof reminderSchema>;

const statusColors: Record<string, string> = {
  pending: "bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-900/30 dark:text-amber-400",
  called: "bg-green-100 text-green-800 border-green-200 dark:bg-green-900/30 dark:text-green-400",
  failed: "bg-red-100 text-red-800 border-red-200 dark:bg-red-900/30 dark:text-red-400",
  cancelled: "bg-slate-100 text-slate-800 border-slate-200 dark:bg-slate-800 dark:text-slate-300",
};

const statusLabels: Record<string, string> = {
  pending: "Pendiente",
  called: "Llamado",
  failed: "Fallido",
  cancelled: "Cancelado",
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
    defaultValues: {
      contactId: undefined,
      title: "",
      message: "",
      scheduledAt: "",
    }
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
        contactId: undefined,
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
        toast({ title: "Recordatorio creado", description: "La llamada ha sido programada correctamente." });
        setIsDialogOpen(false);
      },
      onError: (err: any) => {
        toast({ title: "Error al crear", description: err?.message ?? "No se pudo guardar el recordatorio.", variant: "destructive" });
      }
    }
  });

  const updateMutation = useUpdateReminder({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListRemindersQueryKey() });
        toast({ title: "Recordatorio actualizado", description: "Los cambios se guardaron correctamente." });
        setIsDialogOpen(false);
      },
      onError: (err: any) => {
        toast({ title: "Error al actualizar", description: err?.message ?? "No se pudo actualizar el recordatorio.", variant: "destructive" });
      }
    }
  });

  const deleteMutation = useDeleteReminder({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListRemindersQueryKey() });
        toast({ title: "Recordatorio eliminado" });
      }
    }
  });

  const callMutation = useTriggerCall({
    mutation: {
      onSuccess: (res) => {
        queryClient.invalidateQueries({ queryKey: getListRemindersQueryKey() });
        queryClient.invalidateQueries({ queryKey: getListCallsQueryKey() });
        toast({ title: "Llamada iniciada", description: res.message });
      },
      onError: (err: any) => {
        toast({ title: "Error en la llamada", description: err?.message ?? "Error desconocido", variant: "destructive" });
      }
    }
  });

  const onSubmit = (data: ReminderFormData) => {
    const payload = {
      ...data,
      contactId: Number(data.contactId),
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
          <h1 className="text-3xl font-bold tracking-tight text-foreground font-display">Recordatorios</h1>
          <p className="text-muted-foreground mt-1">Programa llamadas automáticas con IA.</p>
        </div>
        <Button 
          onClick={() => openDialog()}
          className="bg-gradient-to-r from-primary to-primary/90 text-primary-foreground shadow-lg shadow-primary/25 hover:shadow-xl hover:-translate-y-0.5 transition-all duration-200"
        >
          <Plus className="h-5 w-5 mr-2" />
          Nuevo Recordatorio
        </Button>
      </div>

      <Card className="border-border/50 shadow-lg shadow-black/5 bg-card/60 backdrop-blur-xl overflow-hidden">
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="text-xs uppercase bg-secondary/50 text-muted-foreground font-semibold">
                <tr>
                  <th className="px-6 py-4">Estado</th>
                  <th className="px-6 py-4">Programado Para</th>
                  <th className="px-6 py-4">Contacto</th>
                  <th className="px-6 py-4">Título</th>
                  <th className="px-6 py-4 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/50">
                {loadingReminders ? (
                  <tr>
                    <td colSpan={5} className="px-6 py-12 text-center text-muted-foreground font-medium">
                      Cargando recordatorios...
                    </td>
                  </tr>
                ) : reminders?.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-6 py-16 text-center text-muted-foreground">
                      <Clock className="h-12 w-12 mx-auto mb-4 opacity-20" />
                      <p className="font-medium text-lg">Sin recordatorios</p>
                      <p className="text-sm mt-1">Programa tu primera llamada automática para comenzar.</p>
                    </td>
                  </tr>
                ) : (
                  reminders?.map((reminder) => (
                    <tr key={reminder.id} className="hover:bg-muted/50 transition-colors group">
                      <td className="px-6 py-4">
                        <span className={`px-2.5 py-1 text-xs font-semibold rounded-full border ${statusColors[reminder.status] || statusColors.pending}`}>
                          {statusLabels[reminder.status] ?? reminder.status}
                        </span>
                      </td>
                      <td className="px-6 py-4 font-medium text-foreground whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <CalendarIcon className="h-4 w-4 text-primary/70" />
                          {format(new Date(reminder.scheduledAt), "dd/MM/yyyy HH:mm")}
                        </div>
                      </td>
                      <td className="px-6 py-4 text-muted-foreground font-medium">
                        {reminder.contactName || "Desconocido"}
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
                              Llamar Ahora
                            </Button>
                          )}
                          <div className="opacity-0 group-hover:opacity-100 transition-opacity flex items-center">
                            <Button variant="ghost" size="icon" onClick={() => openDialog(reminder)} className="hover:bg-primary/10 hover:text-primary">
                              <Edit2 className="h-4 w-4" />
                            </Button>
                            <Button variant="ghost" size="icon" onClick={() => {
                              if (confirm("¿Estás seguro de que deseas eliminar este recordatorio?")) {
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
            <DialogTitle className="font-display text-xl">
              {editingId ? "Editar Recordatorio" : "Nuevo Recordatorio de Llamada"}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 py-4">
            
            <div className="space-y-2">
              <Label htmlFor="contactId">Contacto</Label>
              <div className="relative">
                <select 
                  id="contactId"
                  {...register("contactId")}
                  defaultValue=""
                  className="flex h-10 w-full appearance-none rounded-xl border border-input bg-background/50 px-3 py-2 text-sm ring-offset-background focus:outline-none focus:ring-4 focus:ring-primary/20 focus:border-primary transition-all disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <option value="">-- Elige un contacto --</option>
                  {contacts?.map(c => (
                    <option key={c.id} value={c.id}>{c.name} ({c.phone})</option>
                  ))}
                </select>
                <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-2 text-muted-foreground">
                  <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7"></path>
                  </svg>
                </div>
              </div>
              {errors.contactId && <p className="text-xs text-destructive font-medium">{errors.contactId.message}</p>}
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="title">Título del Recordatorio</Label>
                <Input 
                  id="title" 
                  placeholder="Recordatorio de medicamento" 
                  {...register("title")} 
                  className="bg-background/50 focus-visible:ring-primary/20 focus-visible:ring-4 rounded-xl"
                />
                {errors.title && <p className="text-xs text-destructive font-medium">{errors.title.message}</p>}
              </div>

              <div className="space-y-2">
                <Label htmlFor="scheduledAt">Fecha y Hora</Label>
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
              <Label htmlFor="message">Mensaje / Instrucciones para la IA</Label>
              <Textarea 
                id="message" 
                placeholder="Ej: Recordarle que tome su medicamento de tensión. Si pregunta cuál, es el Enalapril de 10mg." 
                {...register("message")}
                className="bg-background/50 focus-visible:ring-primary/20 focus-visible:ring-4 resize-none h-32 rounded-xl"
              />
              <p className="text-xs text-muted-foreground flex items-center gap-1 mt-1">
                <AlertCircle className="h-3 w-3" />
                La IA de Gemini usará este mensaje como contexto para hablar con el usuario.
              </p>
              {errors.message && <p className="text-xs text-destructive font-medium">{errors.message.message}</p>}
            </div>

            <DialogFooter className="pt-4">
              <Button type="button" variant="outline" onClick={() => setIsDialogOpen(false)} className="rounded-xl">
                Cancelar
              </Button>
              <Button type="submit" disabled={isPending} className="bg-primary hover:bg-primary/90 text-white shadow-md rounded-xl">
                {isPending ? "Guardando..." : "Programar Llamada"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
