Rails.application.routes.draw do
  get "up" => "rails/health#show", as: :rails_health_check

  post "/graphql", to: "graphql#execute"
  get "/purchase_orders/:id/pdf", to: "purchase_order_documents#pdf"
  get "/purchase_orders/:id/quote_file", to: "purchase_order_documents#show_quote_file"
  put "/purchase_orders/:id/quote_file", to: "purchase_order_documents#attach_quote_file"
end
