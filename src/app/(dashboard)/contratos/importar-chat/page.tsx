import { ChatImportReview } from "@/components/forms/chat-import-review";

export default function ImportarChatPage() {
  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-xl font-semibold text-neutral-900">Importar de chat</h1>
        <p className="text-sm text-neutral-500">
          Pega el texto de un chat de ventas y fijaciones — cada evento identificado se
          muestra como borrador para revisar y confirmar, no se crea nada automático.
        </p>
      </div>
      <ChatImportReview />
    </div>
  );
}
