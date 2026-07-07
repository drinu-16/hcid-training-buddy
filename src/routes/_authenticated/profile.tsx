import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/profile")({
  component: ProfilePage,
});

const CLOTHING_SIZES = ["XS", "S", "M", "L", "XL", "XXL", "XXXL"];
const GLOVE_SIZES = ["Small", "Medium", "Large"];
const BOOT_SIZES = ["36", "37", "38", "39", "40", "41", "42", "43", "44", "45", "46", "47", "48"];
const ROLES = ["Nurse", "Doctor"];
const NURSE_GRADES = ["SN", "SSN", "CN"];
const DOCTOR_GRADES = ["HST", "RS", "Consultant", "Clinical Lead"];
const NURSE_ROSTERS = ["1", "2", "3", "4", "5", "Day", "Night"];

function ProfilePage() {
  const { user } = Route.useRouteContext();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const { data: profile } = useQuery({
    queryKey: ["profile", user.id],
    queryFn: async () => {
      const { data, error } = await supabase.from("profiles").select("*").eq("id", user.id).maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  const [fullName, setFullName] = useState("");
  const [idNumber, setIdNumber] = useState("");
  const [roleTitle, setRoleTitle] = useState("");
  const [contactNumber, setContactNumber] = useState("");
  const [grade, setGrade] = useState("");
  const [roster, setRoster] = useState("");
  const [gownSize, setGownSize] = useState("");
  const [gloveSize, setGloveSize] = useState("");
  const [longGloveSize, setLongGloveSize] = useState("");
  const [bootSize, setBootSize] = useState("");

  useEffect(() => {
    if (profile) {
      setFullName(profile.full_name ?? "");
      setIdNumber(profile.id_number ?? "");
      setRoleTitle(profile.role_title ?? "");
      setContactNumber(profile.contact_number ?? "");
      setGrade(profile.grade ?? "");
      setRoster(profile.roster ?? "");
      setGownSize(profile.gown_size ?? "");
      setGloveSize(profile.glove_size ?? "");
      setLongGloveSize(profile.long_glove_size ?? "");
      setBootSize(profile.boot_size ?? "");
    }
  }, [profile]);

  const isNurse = roleTitle === "Nurse";
  const isDoctor = roleTitle === "Doctor";
  const gradeOptions = isNurse ? NURSE_GRADES : isDoctor ? DOCTOR_GRADES : [];

  const save = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("profiles").upsert({
        id: user.id,
        full_name: fullName,
        id_number: idNumber,
        role_title: roleTitle,
        contact_number: contactNumber || null,
        grade: gradeOptions.length ? grade || null : null,
        roster: isNurse ? roster || null : null,
        gown_size: gownSize || null,
        glove_size: gloveSize || null,
        long_glove_size: longGloveSize || null,
        boot_size: bootSize || null,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Profile saved.");
      qc.invalidateQueries({ queryKey: ["profile", user.id] });
      navigate({ to: "/dashboard" });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : "Save failed"),
  });

  const complete = Boolean(
    fullName &&
      idNumber &&
      roleTitle &&
      contactNumber &&
      (gradeOptions.length === 0 || grade) &&
      (!isNurse || roster) &&
      gownSize &&
      gloveSize &&
      longGloveSize &&
      bootSize,
  );

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Your profile</h1>
        <p className="text-sm text-muted-foreground">
          Keep your identity, role and PPE sizing up to date — this appears on your training record.
        </p>
      </div>

      <form
        className="rounded-2xl border bg-card p-6 shadow-soft space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate();
        }}
      >
        <div className="grid gap-1.5">
          <Label htmlFor="email">Email</Label>
          <Input id="email" value={user.email ?? ""} disabled />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="fullName">Full name and surname</Label>
          <Input id="fullName" value={fullName} onChange={(e) => setFullName(e.target.value)} required maxLength={120} />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="idNumber">ID number</Label>
          <Input id="idNumber" value={idNumber} onChange={(e) => setIdNumber(e.target.value)} required maxLength={40} placeholder="e.g. 0123456M" />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="contactNumber">Contact number</Label>
          <Input
            id="contactNumber"
            type="tel"
            value={contactNumber}
            onChange={(e) => setContactNumber(e.target.value)}
            required
            maxLength={30}
            placeholder="e.g. 99123456"
          />
        </div>

        <div className="grid gap-1.5">
          <Label>Role</Label>
          <Select value={roleTitle} onValueChange={setRoleTitle}>
            <SelectTrigger>
              <SelectValue placeholder="Select role" />
            </SelectTrigger>
            <SelectContent>
              {ROLES.map((r) => (
                <SelectItem key={r} value={r}>{r}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {gradeOptions.length > 0 && (
          <div className="grid gap-4 sm:grid-cols-2 rounded-xl border bg-muted/30 p-4">
            <div className="grid gap-1.5">
              <Label>Grade</Label>
              <Select value={grade} onValueChange={setGrade}>
                <SelectTrigger>
                  <SelectValue placeholder="Select grade" />
                </SelectTrigger>
                <SelectContent>
                  {gradeOptions.map((g) => (
                    <SelectItem key={g} value={g}>{g}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            {isNurse && (
              <div className="grid gap-1.5">
                <Label>Roster</Label>
                <Select value={roster} onValueChange={setRoster}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select roster" />
                  </SelectTrigger>
                  <SelectContent>
                    {NURSE_ROSTERS.map((r) => (
                      <SelectItem key={r} value={r}>{r}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
          </div>
        )}

        <div className="pt-4 border-t">
          <h2 className="text-sm font-semibold">PPE sizing</h2>
          <p className="text-xs text-muted-foreground">
            Used to pre-allocate PPE for your training sessions and deployments.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <SizeSelect
            label="Gown size"
            value={gownSize}
            onChange={setGownSize}
            options={CLOTHING_SIZES}
            placeholder="Select gown size"
          />
          <SizeSelect
            label="Boot Size"
            value={bootSize}
            onChange={setBootSize}
            options={BOOT_SIZES}
            placeholder="Select boot size"
          />
          <SizeSelect
            label="Glove size (standard)"
            value={gloveSize}
            onChange={setGloveSize}
            options={GLOVE_SIZES}
            placeholder="Select glove size"
          />
          <SizeSelect
            label="Long glove size"
            value={longGloveSize}
            onChange={setLongGloveSize}
            options={GLOVE_SIZES}
            placeholder="Select long glove size"
          />
        </div>

        <div className="flex items-center justify-between pt-2">
          <p className="text-xs text-muted-foreground">
            {complete ? "Profile complete ✓" : "Complete required fields to finish your profile."}
          </p>
          <Button type="submit" disabled={save.isPending}>
            {save.isPending ? "Saving…" : "Save profile"}
          </Button>
        </div>
      </form>
    </div>
  );
}

function SizeSelect({
  label,
  value,
  onChange,
  options,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: string[];
  placeholder: string;
}) {
  return (
    <div className="grid gap-1.5">
      <Label>{label}</Label>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger>
          <SelectValue placeholder={placeholder} />
        </SelectTrigger>
        <SelectContent>
          {options.map((o) => (
            <SelectItem key={o} value={o}>{o}</SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
