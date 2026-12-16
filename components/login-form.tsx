'use client'

import { useState, type FormEvent } from 'react'
import { useRouter } from 'next/navigation'
import { IceCreamCone } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { createClient } from '@/lib/supabase/client'

export function LoginForm() {
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [message, setMessage] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setMessage('')
    setIsSubmitting(true)

    const supabase = createClient()
    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    })

    if (error) {
      const lowerMessage = error.message.toLowerCase()
      if (error.status === 429 || error.code?.includes('rate')) {
        setMessage('Se alcanzó el límite de intentos. Espera un momento y vuelve a intentar.')
      } else if (lowerMessage.includes('email not confirmed')) {
        setMessage('Confirma tu correo electrónico desde el enlace que recibiste antes de ingresar.')
      } else {
        setMessage('Correo o contraseña incorrectos.')
      }
      setIsSubmitting(false)
      return
    }

    router.refresh()
    setIsSubmitting(false)
  }

  return (
    <main className="flex min-h-dvh items-center justify-center bg-background px-4 py-8 sm:py-12">
      <div className="w-full max-w-md">
        <div className="mb-6 flex items-center justify-center gap-3">
          <div className="flex size-12 items-center justify-center rounded-2xl bg-primary text-primary-foreground">
            <IceCreamCone aria-hidden="true" />
          </div>
          <div>
            <p className="font-semibold tracking-[0.16em] text-foreground">BOMU HELADOS</p>
            <p className="text-sm text-muted-foreground">Caja y administración</p>
          </div>
        </div>

        <Card className="border-0 shadow-lg">
          <CardHeader>
            <CardTitle className="text-xl">Acceso del equipo</CardTitle>
            <CardDescription>Ingresa con tu cuenta autorizada para acceder a caja o administración.</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit}>
              <FieldGroup className="gap-4">
                <Field>
                  <FieldLabel htmlFor="email">Correo electrónico</FieldLabel>
                  <Input
                    id="email"
                    type="email"
                    autoComplete="username"
                    inputMode="email"
                    placeholder="nombre@bomu.com"
                    value={email}
                    onChange={(event) => setEmail(event.currentTarget.value)}
                    required
                    className="h-12 rounded-xl bg-card px-3"
                  />
                </Field>
                <Field>
                  <FieldLabel htmlFor="password">Contraseña</FieldLabel>
                  <Input
                    id="password"
                    type="password"
                    autoComplete="current-password"
                    value={password}
                    onChange={(event) => setPassword(event.currentTarget.value)}
                    required
                    className="h-12 rounded-xl bg-card px-3"
                  />
                  <FieldDescription>Tu panel se determina según el rol asignado a tu cuenta.</FieldDescription>
                  {message && <FieldError>{message}</FieldError>}
                </Field>
                <Button type="submit" disabled={isSubmitting || !email.trim() || !password} className="h-12 w-full rounded-full text-base">
                  {isSubmitting ? 'Ingresando…' : 'Ingresar'}
                </Button>
              </FieldGroup>
            </form>
          </CardContent>
        </Card>
        <p className="mt-5 text-center text-sm text-muted-foreground">Acceso exclusivo para personal autorizado.</p>
      </div>
    </main>
  )
}
