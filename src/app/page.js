import EscopoVoiceBox from "../components/EscopoVoiceBox";
import GestaoPedidosBox from "../components/GestaoPedidosBox";

export default function HomePage() {
  return (
    <main className="mx-auto max-w-4xl px-4 py-6">
      <EscopoVoiceBox />
      <GestaoPedidosBox />
    </main>
  );
}
