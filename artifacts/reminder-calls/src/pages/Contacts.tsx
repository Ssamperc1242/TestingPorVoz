import { useState } from "react";
import { 
  useListContacts, 
  useCreateContact, 
  useUpdateContact, 
  useDeleteContact,
  getListContactsQueryKey
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { Users, Plus, Edit2, Trash2, Phone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

const contactSchema = z.object({
  name: z.string().min(1, "Name is required"),
  phone: z.string().min(1, "Phone number is required"),
  notes: z.string().optional().nullable(),
});

type ContactFormData = z.infer<typeof contactSchema>;

export default function Contacts() {
  const { data: contacts, isLoading } = useListContacts();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);

  const { register, handleSubmit, reset, formState: { errors } } = useForm<ContactFormData>({
    resolver: zodResolver(contactSchema),
    defaultValues: { name: "", phone: "", notes: "" }
  });

  const openDialog = (contact?: any) => {
    if (contact) {
      setEditingId(contact.id);
      reset({ name: contact.name, phone: contact.phone, notes: contact.notes || "" });
    } else {
      setEditingId(null);
      reset({ name: "", phone: "", notes: "" });
    }
    setIsDialogOpen(true);
  };

  const createMutation = useCreateContact({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListContactsQueryKey() });
        toast({ title: "Success", description: "Contact created successfully." });
        setIsDialogOpen(false);
      }
    }
  });

  const updateMutation = useUpdateContact({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListContactsQueryKey() });
        toast({ title: "Success", description: "Contact updated successfully." });
        setIsDialogOpen(false);
      }
    }
  });

  const deleteMutation = useDeleteContact({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListContactsQueryKey() });
        toast({ title: "Success", description: "Contact deleted." });
      }
    }
  });

  const onSubmit = (data: ContactFormData) => {
    if (editingId) {
      updateMutation.mutate({ id: editingId, data });
    } else {
      createMutation.mutate({ data });
    }
  };

  const isPending = createMutation.isPending || updateMutation.isPending;

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-foreground font-display">Contacts</h1>
          <p className="text-muted-foreground mt-1">Manage patients and recipients.</p>
        </div>
        <Button 
          onClick={() => openDialog()}
          className="bg-gradient-to-r from-primary to-primary/90 text-primary-foreground shadow-lg shadow-primary/25 hover:shadow-xl hover:-translate-y-0.5 transition-all duration-200"
        >
          <Plus className="h-5 w-5 mr-2" />
          Add Contact
        </Button>
      </div>

      <Card className="border-border/50 shadow-lg shadow-black/5 bg-card/60 backdrop-blur-xl overflow-hidden">
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="text-xs uppercase bg-secondary/50 text-muted-foreground font-semibold">
                <tr>
                  <th className="px-6 py-4">Name</th>
                  <th className="px-6 py-4">Phone</th>
                  <th className="px-6 py-4 hidden md:table-cell">Notes</th>
                  <th className="px-6 py-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/50">
                {isLoading ? (
                  <tr>
                    <td colSpan={4} className="px-6 py-12 text-center text-muted-foreground font-medium">
                      Loading contacts...
                    </td>
                  </tr>
                ) : contacts?.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-6 py-16 text-center text-muted-foreground">
                      <Users className="h-12 w-12 mx-auto mb-4 opacity-20" />
                      <p className="font-medium text-lg">No contacts found</p>
                      <p className="text-sm mt-1">Add your first contact to get started.</p>
                    </td>
                  </tr>
                ) : (
                  contacts?.map((contact) => (
                    <tr key={contact.id} className="hover:bg-muted/50 transition-colors group">
                      <td className="px-6 py-4 font-semibold text-foreground">
                        {contact.name}
                      </td>
                      <td className="px-6 py-4 text-muted-foreground font-medium flex items-center gap-2">
                        <Phone className="h-4 w-4 opacity-50" />
                        {contact.phone}
                      </td>
                      <td className="px-6 py-4 hidden md:table-cell text-muted-foreground max-w-xs truncate">
                        {contact.notes || "-"}
                      </td>
                      <td className="px-6 py-4 text-right">
                        <div className="flex items-center justify-end gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                          <Button variant="ghost" size="icon" onClick={() => openDialog(contact)} className="hover:bg-primary/10 hover:text-primary transition-colors">
                            <Edit2 className="h-4 w-4" />
                          </Button>
                          <Button variant="ghost" size="icon" onClick={() => {
                            if (confirm("Are you sure you want to delete this contact?")) {
                              deleteMutation.mutate({ id: contact.id });
                            }
                          }} className="hover:bg-destructive/10 hover:text-destructive transition-colors">
                            <Trash2 className="h-4 w-4" />
                          </Button>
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
        <DialogContent className="sm:max-w-md border-border/50 shadow-2xl">
          <DialogHeader>
            <DialogTitle className="font-display text-xl">{editingId ? "Edit Contact" : "Add New Contact"}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="name">Full Name</Label>
              <Input 
                id="name" 
                placeholder="Jane Doe" 
                {...register("name")} 
                className="bg-background/50 focus-visible:ring-primary/20 focus-visible:ring-4"
              />
              {errors.name && <p className="text-xs text-destructive font-medium">{errors.name.message}</p>}
            </div>
            
            <div className="space-y-2">
              <Label htmlFor="phone">Phone Number</Label>
              <Input 
                id="phone" 
                placeholder="+1234567890" 
                {...register("phone")} 
                className="bg-background/50 focus-visible:ring-primary/20 focus-visible:ring-4"
              />
              {errors.phone && <p className="text-xs text-destructive font-medium">{errors.phone.message}</p>}
            </div>

            <div className="space-y-2">
              <Label htmlFor="notes">Notes (Optional)</Label>
              <Textarea 
                id="notes" 
                placeholder="Patient prefers morning calls..." 
                {...register("notes")}
                className="bg-background/50 focus-visible:ring-primary/20 focus-visible:ring-4 resize-none h-24"
              />
            </div>

            <DialogFooter className="pt-4">
              <Button type="button" variant="outline" onClick={() => setIsDialogOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={isPending} className="bg-primary hover:bg-primary/90 text-white shadow-md">
                {isPending ? "Saving..." : "Save Contact"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
