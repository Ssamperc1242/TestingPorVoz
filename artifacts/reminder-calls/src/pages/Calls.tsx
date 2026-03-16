import { useState } from "react";
import { useListCalls } from "@workspace/api-client-react";
import { format } from "date-fns";
import { PhoneCall, FileText, CheckCircle2, XCircle, Clock } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";

const statusIcons: Record<string, any> = {
  "completed": <CheckCircle2 className="h-4 w-4 text-green-500" />,
  "failed": <XCircle className="h-4 w-4 text-red-500" />,
  "in-progress": <Clock className="h-4 w-4 text-blue-500" />,
  "initiated": <PhoneCall className="h-4 w-4 text-slate-500" />
};

export default function Calls() {
  const { data: calls, isLoading } = useListCalls();
  const [selectedTranscript, setSelectedTranscript] = useState<string | null>(null);
  const [isTranscriptOpen, setIsTranscriptOpen] = useState(false);

  const openTranscript = (transcript: string | null) => {
    setSelectedTranscript(transcript || "No se grabó transcripción para esta llamada.");
    setIsTranscriptOpen(true);
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-bold tracking-tight text-foreground font-display">Historial de Llamadas</h1>
        <p className="text-muted-foreground">Registros detallados de todas las llamadas con IA.</p>
      </div>

      <Card className="border-border/50 shadow-lg shadow-black/5 bg-card/60 backdrop-blur-xl overflow-hidden">
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="text-xs uppercase bg-secondary/50 text-muted-foreground font-semibold">
                <tr>
                  <th className="px-6 py-4">Estado</th>
                  <th className="px-6 py-4">Contacto</th>
                  <th className="px-6 py-4">Fecha y Hora</th>
                  <th className="px-6 py-4">Duración</th>
                  <th className="px-6 py-4 text-right">Detalles</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/50">
                {isLoading ? (
                  <tr>
                    <td colSpan={5} className="px-6 py-12 text-center text-muted-foreground font-medium">
                      Cargando historial...
                    </td>
                  </tr>
                ) : calls?.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-6 py-16 text-center text-muted-foreground">
                      <PhoneCall className="h-12 w-12 mx-auto mb-4 opacity-20" />
                      <p className="font-medium text-lg">Sin llamadas aún</p>
                      <p className="text-sm mt-1">Activa un recordatorio para ver los registros aquí.</p>
                    </td>
                  </tr>
                ) : (
                  calls?.map((call) => (
                    <tr key={call.id} className="hover:bg-muted/50 transition-colors">
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-2">
                          {statusIcons[call.status] || <PhoneCall className="h-4 w-4" />}
                          <span className="font-medium capitalize">{call.status}</span>
                        </div>
                      </td>
                      <td className="px-6 py-4 font-semibold text-foreground">
                        {call.contactName || "Desconocido"}
                      </td>
                      <td className="px-6 py-4 text-muted-foreground font-medium whitespace-nowrap">
                        {format(new Date(call.createdAt), "dd/MM/yyyy HH:mm")}
                      </td>
                      <td className="px-6 py-4 text-muted-foreground">
                        {call.duration ? `${call.duration}s` : "-"}
                      </td>
                      <td className="px-6 py-4 text-right">
                        <Button 
                          variant="outline" 
                          size="sm" 
                          onClick={() => openTranscript(call.transcript)}
                          className="bg-background/50 hover:bg-primary hover:text-primary-foreground transition-all duration-300 rounded-lg"
                        >
                          <FileText className="h-3.5 w-3.5 mr-2" />
                          Transcripción
                        </Button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      <Dialog open={isTranscriptOpen} onOpenChange={setIsTranscriptOpen}>
        <DialogContent className="sm:max-w-2xl border-border/50 shadow-2xl">
          <DialogHeader>
            <DialogTitle className="font-display text-xl flex items-center gap-2">
              <FileText className="h-5 w-5 text-primary" />
              Transcripción de Llamada
            </DialogTitle>
          </DialogHeader>
          <div className="mt-4 p-4 rounded-xl bg-secondary/50 border border-border/50 max-h-[60vh] overflow-y-auto">
            <p className="whitespace-pre-wrap text-sm leading-relaxed font-medium text-foreground/80">
              {selectedTranscript}
            </p>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
