import { useState } from "react";
import { useClients, useCreateClient, useUpdateClient, useDeleteClient } from "@/hooks/use-clients";
import { type Client } from "@/lib/api-client";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Users, Plus, Pencil, Trash2, Loader2, MapPin, Phone } from "lucide-react";

export default function Clients() {
  const { data: clients, isLoading } = useClients();
  const createClient = useCreateClient();
  const updateClient = useUpdateClient();
  const deleteClient = useDeleteClient();

  const [isOpen, setIsOpen] = useState(false);
  const [editingClient, setEditingClient] = useState<Client | null>(null);
  
  const [formData, setFormData] = useState({
    name: "",
    address: "",
    phone: "",
    hourly_rate: "100"
  });

  const handleOpen = (client?: Client) => {
    if (client) {
      setEditingClient(client);
      setFormData({
        name: client.name,
        address: client.address || "",
        phone: client.phone || "",
        hourly_rate: client.hourly_rate.toString()
      });
    } else {
      setEditingClient(null);
      setFormData({ name: "", address: "", phone: "", hourly_rate: "100" });
    }
    setIsOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const payload = {
      name: formData.name,
      address: formData.address,
      phone: formData.phone,
      hourly_rate: parseFloat(formData.hourly_rate)
    };

    if (editingClient) {
      updateClient.mutate({ id: editingClient.id, ...payload }, {
        onSuccess: () => setIsOpen(false)
      });
    } else {
      createClient.mutate(payload, {
        onSuccess: () => setIsOpen(false)
      });
    }
  };

  const handleDelete = (id: string) => {
    if (confirm("Are you sure you want to delete this client?")) {
      deleteClient.mutate(id);
    }
  };

  if (isLoading) {
    return <div className="flex h-64 items-center justify-center"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>;
  }

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-display font-bold">Clients</h1>
          <p className="text-muted-foreground mt-1">Manage your customer relationships</p>
        </div>

        <Dialog open={isOpen} onOpenChange={setIsOpen}>
          <DialogTrigger asChild>
            <Button onClick={() => handleOpen()} className="rounded-xl shadow-lg shadow-primary/20 gap-2">
              <Plus className="h-4 w-4" /> Add Client
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-[425px] rounded-2xl">
            <DialogHeader>
              <DialogTitle>{editingClient ? "Edit Client" : "Add New Client"}</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4 mt-4">
              <div className="space-y-2">
                <Label htmlFor="name">Company / Name</Label>
                <Input 
                  id="name" 
                  value={formData.name} 
                  onChange={e => setFormData({...formData, name: e.target.value})} 
                  required 
                  className="rounded-lg"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="phone">Phone Number</Label>
                <Input 
                  id="phone" 
                  value={formData.phone} 
                  onChange={e => setFormData({...formData, phone: e.target.value})} 
                  className="rounded-lg"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="address">Address</Label>
                <Input 
                  id="address" 
                  value={formData.address} 
                  onChange={e => setFormData({...formData, address: e.target.value})} 
                  className="rounded-lg"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="hourly_rate">Default Hourly Rate ($)</Label>
                <Input 
                  id="hourly_rate" 
                  type="number" 
                  step="0.01" 
                  value={formData.hourly_rate} 
                  onChange={e => setFormData({...formData, hourly_rate: e.target.value})} 
                  required 
                  className="rounded-lg"
                />
              </div>
              <DialogFooter className="mt-6">
                <Button type="submit" disabled={createClient.isPending || updateClient.isPending} className="w-full rounded-xl">
                  {editingClient ? "Save Changes" : "Create Client"}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      <Card className="rounded-2xl border-none shadow-sm overflow-hidden bg-card">
        {clients?.length === 0 ? (
          <div className="py-16 flex flex-col items-center justify-center text-muted-foreground">
            <Users className="h-16 w-16 mb-4 opacity-20" />
            <h3 className="text-lg font-medium text-foreground mb-1">No clients yet</h3>
            <p className="text-sm">Add your first client to start tracking time.</p>
            <Button onClick={() => handleOpen()} variant="outline" className="mt-6 rounded-xl">
              Add Client
            </Button>
          </div>
        ) : (
          <Table>
            <TableHeader className="bg-muted/50">
              <TableRow className="border-none">
                <TableHead className="font-semibold text-foreground/80">Client Name</TableHead>
                <TableHead className="font-semibold text-foreground/80">Contact Info</TableHead>
                <TableHead className="font-semibold text-foreground/80 text-right">Hourly Rate</TableHead>
                <TableHead className="font-semibold text-foreground/80 text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {clients?.map((client) => (
                <TableRow key={client.id} className="group border-b border-border/50 hover:bg-muted/30 transition-colors">
                  <TableCell className="font-medium">
                    <div className="flex items-center gap-3">
                      <div className="h-9 w-9 rounded-lg bg-primary/10 text-primary flex items-center justify-center font-bold text-sm">
                        {client.name.charAt(0)}
                      </div>
                      {client.name}
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-col gap-1 text-xs text-muted-foreground">
                      {client.phone && <div className="flex items-center gap-1.5"><Phone className="h-3 w-3" /> {client.phone}</div>}
                      {client.address && <div className="flex items-center gap-1.5"><MapPin className="h-3 w-3" /> {client.address}</div>}
                      {!client.phone && !client.address && <span className="italic opacity-50">No details provided</span>}
                    </div>
                  </TableCell>
                  <TableCell className="text-right font-medium">
                    ${Number(client.hourly_rate).toFixed(2)}/hr
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                      <Button variant="ghost" size="icon" onClick={() => handleOpen(client)} className="h-8 w-8 text-muted-foreground hover:text-foreground">
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button variant="ghost" size="icon" onClick={() => handleDelete(client.id)} className="h-8 w-8 text-muted-foreground hover:text-destructive">
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Card>
    </div>
  );
}
