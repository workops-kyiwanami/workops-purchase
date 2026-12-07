module Types
  class BaseObject < GraphQL::Schema::Object
    def current_user = context.fetch(:current_user)
  end
end
