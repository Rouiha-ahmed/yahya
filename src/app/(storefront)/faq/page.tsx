const questions = [
  [
    "Comment payer ?",
    "Le paiement s’effectue en espèces au moment de la livraison.",
  ],
  [
    "Où livrez-vous ?",
    "Les villes actives sont affichées au panier et à la page Livraison et retours.",
  ],
  [
    "Comment suivre une commande ?",
    "Utilisez votre référence et le numéro de téléphone saisi lors de la commande.",
  ],
];

export default function FaqPage() {
  return (
    <section className="mx-auto max-w-3xl px-4 py-16">
      <h1 className="font-display text-4xl font-extrabold">
        Questions fréquentes
      </h1>
      <div className="bg-card mt-8 divide-y rounded-2xl border">
        {questions.map(([question, answer]) => (
          <details key={question} className="group p-5">
            <summary className="cursor-pointer font-semibold">
              {question}
            </summary>
            <p className="text-muted-foreground mt-3 text-sm leading-7">
              {answer}
            </p>
          </details>
        ))}
      </div>
    </section>
  );
}
