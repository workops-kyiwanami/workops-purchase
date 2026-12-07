module Mutations
  class BaseMutation < GraphQL::Schema::Mutation
    null false

    private

    def current_user = context.fetch(:current_user)

    def require_manager!
      raise Purchasing::Forbidden unless current_user.purchase_manager?
    end

    def find_order(id)
      PurchaseOrder.of_company(current_user.company_id).find_by(id: id) or raise Purchasing::NotFound, "発注が見つかりません。"
    end

    def line_attributes(lines) = lines.map(&:to_h)
  end
end
