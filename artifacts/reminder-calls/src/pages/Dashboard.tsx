import { 
  useListContacts, 
  useListReminders, 
  useListCalls 
} from "@workspace/api-client-react";
import { Users, Clock, PhoneCall, ArrowRight, CheckCircle2, XCircle } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Link } from "wouter";
import { format } from "date-fns";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from "recharts";

export default function Dashboard() {
  const { data: contacts, isLoading: isLoadingContacts } = useListContacts();
  const { data: reminders, isLoading: isLoadingReminders } = useListReminders();
  const { data: calls, isLoading: isLoadingCalls } = useListCalls();

  const pendingReminders = reminders?.filter(r => r.status === 'pending') || [];
  const completedCalls = calls?.filter(c => c.status === 'completed') || [];
  const recentCalls = calls?.slice().sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()).slice(0, 5) || [];

  const callStatusData = [
    { name: "Iniciadas", count: calls?.filter(c => c.status === 'initiated').length || 0, color: "#94a3b8" },
    { name: "En Progreso", count: calls?.filter(c => c.status === 'in-progress').length || 0, color: "#38bdf8" },
    { name: "Completadas", count: calls?.filter(c => c.status === 'completed').length || 0, color: "#10b981" },
    { name: "Fallidas", count: calls?.filter(c => c.status === 'failed').length || 0, color: "#ef4444" },
  ];

  const isLoading = isLoadingContacts || isLoadingReminders || isLoadingCalls;

  if (isLoading) {
    return (
      <div className="flex h-[60vh] w-full items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <div className="h-10 w-10 animate-spin rounded-full border-4 border-primary border-t-transparent shadow-lg shadow-primary/20"></div>
          <p className="text-muted-foreground animate-pulse font-medium">Cargando panel...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl md:text-4xl font-bold tracking-tight text-foreground font-display">
          Bienvenido
        </h1>
        <p className="text-muted-foreground text-lg">Aquí está el resumen de tus recordatorios de hoy.</p>
      </div>

      <div className="grid gap-6 md:grid-cols-3">
        {/* Stat Cards */}
        <Card className="border-border/50 shadow-lg shadow-black/5 bg-card/60 backdrop-blur-xl">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">Total Contactos</CardTitle>
            <div className="h-12 w-12 rounded-xl bg-primary/10 flex items-center justify-center">
              <Users className="h-6 w-6 text-primary" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-4xl font-bold font-display">{contacts?.length || 0}</div>
            <p className="text-xs text-muted-foreground mt-2 font-medium">Registrados en el sistema</p>
          </CardContent>
        </Card>

        <Card className="border-border/50 shadow-lg shadow-black/5 bg-card/60 backdrop-blur-xl">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">Recordatorios Pendientes</CardTitle>
            <div className="h-12 w-12 rounded-xl bg-amber-500/10 flex items-center justify-center">
              <Clock className="h-6 w-6 text-amber-500" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-4xl font-bold font-display text-amber-600">{pendingReminders.length}</div>
            <p className="text-xs text-muted-foreground mt-2 font-medium">En espera de llamada</p>
          </CardContent>
        </Card>

        <Card className="border-border/50 shadow-lg shadow-black/5 bg-card/60 backdrop-blur-xl">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">Llamadas Exitosas</CardTitle>
            <div className="h-12 w-12 rounded-xl bg-green-500/10 flex items-center justify-center">
              <PhoneCall className="h-6 w-6 text-green-500" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-4xl font-bold font-display text-green-600">{completedCalls.length}</div>
            <p className="text-xs text-muted-foreground mt-2 font-medium">Conversaciones con IA completadas</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-7">
        {/* Chart */}
        <Card className="md:col-span-2 lg:col-span-4 border-border/50 shadow-lg shadow-black/5 bg-card/60 backdrop-blur-xl">
          <CardHeader>
            <CardTitle className="font-display text-xl">Volumen y Estado de Llamadas</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-[300px] w-full mt-4">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={callStatusData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <XAxis dataKey="name" stroke="#888888" fontSize={12} tickLine={false} axisLine={false} />
                  <YAxis stroke="#888888" fontSize={12} tickLine={false} axisLine={false} tickFormatter={(value) => `${value}`} />
                  <Tooltip 
                    cursor={{fill: 'transparent'}}
                    contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }}
                  />
                  <Bar dataKey="count" radius={[6, 6, 0, 0]} maxBarSize={60}>
                    {callStatusData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {/* Recent Calls */}
        <Card className="md:col-span-1 lg:col-span-3 border-border/50 shadow-lg shadow-black/5 bg-card/60 backdrop-blur-xl">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="font-display text-xl">Llamadas Recientes</CardTitle>
            <Link href="/calls" className="text-sm font-medium text-primary hover:underline flex items-center gap-1">
              Ver todas <ArrowRight className="h-4 w-4" />
            </Link>
          </CardHeader>
          <CardContent>
            <div className="space-y-6">
              {recentCalls.length === 0 ? (
                <div className="text-center py-10 text-muted-foreground">
                  <PhoneCall className="h-10 w-10 mx-auto opacity-20 mb-3" />
                  <p>Sin llamadas recientes</p>
                </div>
              ) : (
                recentCalls.map(call => (
                  <div key={call.id} className="flex items-center gap-4 group">
                    <div className={`h-10 w-10 rounded-full flex items-center justify-center shrink-0 shadow-sm
                      ${call.status === 'completed' ? 'bg-green-100 text-green-600' : 
                        call.status === 'failed' ? 'bg-red-100 text-red-600' : 
                        'bg-blue-100 text-blue-600'}`}>
                      {call.status === 'completed' ? <CheckCircle2 className="h-5 w-5" /> : 
                       call.status === 'failed' ? <XCircle className="h-5 w-5" /> : 
                       <PhoneCall className="h-5 w-5" />}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-bold text-foreground truncate">
                        {call.contactName || "Contacto desconocido"}
                      </p>
                      <p className="text-xs text-muted-foreground flex items-center gap-2 mt-0.5">
                        <span className="capitalize font-medium">{call.status}</span>
                        <span>•</span>
                        {format(new Date(call.createdAt), "dd/MM/yyyy HH:mm")}
                      </p>
                    </div>
                    {call.duration && (
                      <div className="text-xs font-semibold bg-secondary px-2.5 py-1 rounded-full text-secondary-foreground">
                        {call.duration}s
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
