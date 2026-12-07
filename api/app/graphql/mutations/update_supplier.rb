module Mutations
  class UpdateSupplier < BaseMutation
    argument :id, ID
    argument :name, String
    argument :registration_number, String, required: false, default_value: nil
    argument :is_active, Boolean
    type Types::SupplierType

    def resolve(id:, name:, is_active:, registration_number:)
      require_manager!
      supplier = Supplier.of_company(current_user.company_id).find_by(id: id) or
        raise Purchasing::NotFound, "仕入先が見つかりません。"
      supplier.update!(name: name, registration_number: registration_number.presence, is_active: is_active)
      supplier
    end
  end
end
