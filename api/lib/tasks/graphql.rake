namespace :graphql do
  desc "web の codegen が読む schema.graphql を書き出す"
  task dump: :environment do
    Rails.root.join("schema.graphql").write(PurchaseSchema.to_definition)
  end
end
