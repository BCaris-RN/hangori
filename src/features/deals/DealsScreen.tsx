import { useState } from "react";
import type { Deal, Restaurant } from "@/contracts/index";
import { useProfile } from "@/app/ProfileProvider";
import { LINK_OUT_LABEL, dollars } from "@/app/deals";
import Sheet from "@/ui/Sheet";
import "./DealsScreen.css";

interface OpenDeal {
  deal: Deal;
  restaurant: Restaurant;
}

export default function DealsScreen() {
  const { deals } = useProfile();
  const [open, setOpen] = useState<OpenDeal | null>(null);

  return (
    <div className="screen" data-testid="screen-deals">
      <h1>Deals</h1>
      <p className="lede">Coupons from made-up local restaurants. Pay with a deal, log the receipt, save money.</p>

      {!deals && <p className="lede">Loading deals...</p>}

      {deals && (
        <ul className="restaurants">
          {deals.restaurants.map((restaurant) => {
            const list = deals.deals.filter((d) => d.restaurantId === restaurant.id);
            return (
              <li key={restaurant.id} className="restaurant panel" data-testid={`restaurant-${restaurant.id}`}>
                <header className="restaurant__head">
                  <h2 className="restaurant__name">{restaurant.name}</h2>
                  <p className="restaurant__meta">
                    {restaurant.category} · {restaurant.address}
                  </p>
                </header>
                <ul className="deals">
                  {list.map((deal) => (
                    <li key={deal.id} className="deal" data-testid={`deal-${deal.id}`}>
                      <h3 className="deal__title">{deal.title}</h3>
                      <p className="deal__desc">{deal.description}</p>
                      <p className="deal__chips">
                        {deal.code && <span className="chip chip--code">Code {deal.code}</span>}
                        {deal.estimatedSavingsCents !== null && (
                          <span className="chip chip--green">Save about {dollars(deal.estimatedSavingsCents)}</span>
                        )}
                      </p>
                      <p className="deal__terms">{deal.terms}</p>
                      <button
                        type="button"
                        className="btn btn--small"
                        onClick={() => setOpen({ deal, restaurant })}
                        data-testid={`open-${deal.id}`}
                      >
                        {LINK_OUT_LABEL}
                      </button>
                    </li>
                  ))}
                </ul>
              </li>
            );
          })}
        </ul>
      )}

      <p className="fineprint">
        Demo data only. The button opens a note here instead of leaving the app, and Hangori never asks for a food-app
        login.
      </p>

      {open && (
        <Sheet title={LINK_OUT_LABEL} onClose={() => setOpen(null)} testId="food-app-sheet">
          <p className="sheet__deal">
            {open.restaurant.name} · {open.deal.title}
          </p>
          <p className="sheet__text" data-testid="food-app-sheet-text">
            In the full app this opens your food app with {open.deal.code ? `code ${open.deal.code}` : "this deal"}{" "}
            ready. This demo uses made-up restaurants.
          </p>
        </Sheet>
      )}
    </div>
  );
}
