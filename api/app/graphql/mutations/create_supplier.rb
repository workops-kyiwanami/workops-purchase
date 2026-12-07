module Mutations
  class CreateSupplier < BaseMutation
    argument :name, String
    argument :registration_number, String, required: false, default_value: nil
    type Types::SupplierType

    def resolve(name:, registration_number:)
      require_manager!
      Supplier.create!(company_id: current_user.company_id, name: name, registration_number: registration_number.presence)
    end
  end
end
