import { useState } from "react";
import { useServices, useCreateService, useUpdateService, useDeleteService } from "@/hooks/use-services";
import { type Service } from "@/lib/api-client";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Briefcase, Plus, Pencil, Trash2, Loader2 } from "lucide-react";

export default function Services() {
  const { data: services, isLoading } = useServices();
  const createService = useCreateService();
  const updateService = useUpdateService();
  const deleteService = useDeleteService();

  const [isOpen, setIsOpen] = useState(false);
  const [editingService, setEditingService] = useState<Service | null>(null);
  
  const [formData, setFormData] = useState({
    name: "",
    default_rate: "100"
  });

  const handleOpen = (service?: Service) => {
    if (service) {
      setEditingService(service);
      setFormData({
        name: service.name,
        default_rate: service.default_rate.toString()
      });
    } else {
      setEditingService(null);
      setFormData({ name: "", default_rate: "100" });
    }
    setIsOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const payload = {
      name: formData.name,
      default_rate: parseFloat(formData.default_rate)
    };

    if (editingService) {
      updateService.mutate({ id: editingService.id, ...payload }, {
        onSuccess: () => setIsOpen(false)
      });
    } else {
      createService.mutate(payload, {
        onSuccess: () => setIsOpen(false)
      });
    }
  };

  const handleDelete = (id: string) => {
    if (confirm("Are you sure you want to delete this service?")) {
      deleteService.mutate(id);
    }
  };

  if (isLoading) {
    return <div className="flex h-64 items-center justify-center"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>;
  }

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-display font-bold">Services</h1>
          <p className="text-muted-foreground mt-1">Define your offerings and base rates</p>
        </div>

        <Dialog open={isOpen} onOpenChange={setIsOpen}>
          <DialogTrigger asChild>
            <Button onClick={() => handleOpen()} className="rounded-xl shadow-lg shadow-primary/20 gap-2">
              <Plus className="h-4 w-4" /> Add Service
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-[425px] rounded-2xl">
            <DialogHeader>
              <DialogTitle>{editingService ? "Edit Service" : "Add New Service"}</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4 mt-4">
              <div className="space-y-2">
                <Label htmlFor="name">Service Name</Label>
                <Input 
                  id="name" 
                  value={formData.name} 
                  onChange={e => setFormData({...formData, name: e.target.value})} 
                  required 
                  className="rounded-lg"
                  placeholder="e.g. Initial Consultation"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="default_rate">Default Hourly Rate ($)</Label>
                <Input 
                  id="default_rate" 
                  type="number" 
                  step="0.01" 
                  value={formData.default_rate} 
                  onChange={e => setFormData({...formData, default_rate: e.target.value})} 
                  required 
                  className="rounded-lg"
                />
              </div>
              <DialogFooter className="mt-6">
                <Button type="submit" disabled={createService.isPending || updateService.isPending} className="w-full rounded-xl">
                  {editingService ? "Save Changes" : "Create Service"}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      <Card className="rounded-2xl border-none shadow-sm overflow-hidden bg-card max-w-4xl">
        {services?.length === 0 ? (
          <div className="py-16 flex flex-col items-center justify-center text-muted-foreground">
            <Briefcase className="h-16 w-16 mb-4 opacity-20" />
            <h3 className="text-lg font-medium text-foreground mb-1">No services defined</h3>
            <p className="text-sm">Create services to speed up time tracking.</p>
            <Button onClick={() => handleOpen()} variant="outline" className="mt-6 rounded-xl">
              Add Service
            </Button>
          </div>
        ) : (
          <Table>
            <TableHeader className="bg-muted/50">
              <TableRow className="border-none">
                <TableHead className="font-semibold text-foreground/80 w-full">Service Name</TableHead>
                <TableHead className="font-semibold text-foreground/80 text-right">Default Rate</TableHead>
                <TableHead className="font-semibold text-foreground/80 text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {services?.map((service) => (
                <TableRow key={service.id} className="group border-b border-border/50 hover:bg-muted/30 transition-colors">
                  <TableCell className="font-medium">
                    {service.name}
                  </TableCell>
                  <TableCell className="text-right font-medium">
                    ${Number(service.default_rate).toFixed(2)}/hr
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                      <Button variant="ghost" size="icon" onClick={() => handleOpen(service)} className="h-8 w-8 text-muted-foreground hover:text-foreground">
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button variant="ghost" size="icon" onClick={() => handleDelete(service.id)} className="h-8 w-8 text-muted-foreground hover:text-destructive">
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
