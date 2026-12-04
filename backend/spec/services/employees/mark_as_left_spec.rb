require "rails_helper"

RSpec.describe Employees::MarkAsLeft do
  let(:employee) { create(:employee, hire_date: Date.new(2024, 3, 1)) }

  before { create(:salary_change, employee:, amount: "50000.00", effective_on: Date.new(2024, 3, 1)) }

  def mark(left_on: "2025-06-30", on: employee)
    described_class.new(on, left_on:)
  end

  it "marks the employee as left on the date and keeps the row", :aggregate_failures do
    expect(mark.call).to be(true)
    expect(employee.reload).to have_attributes(status: "left", left_on: Date.new(2025, 6, 30))
    expect(employee.salary_changes.count).to eq(1)
  end

  it "accepts today and the hire date", :aggregate_failures do
    expect(mark(left_on: Date.current.iso8601).call).to be(true)
    expect(mark(left_on: "2024-03-01", on: create(:employee, hire_date: Date.new(2024, 3, 1))).call).to be(true)
  end

  it "accepts today in Kolkata when it is still yesterday in UTC" do
    travel_to(Time.utc(2026, 3, 1, 20, 0)) do
      expect(mark(left_on: "2026-03-02").call).to be(true)
    end
  end

  it "accepts the date of the latest salary change" do
    create(:salary_change, employee:, amount: "55000.00", effective_on: Date.new(2025, 4, 1))

    expect(mark(left_on: "2025-04-01").call).to be(true)
  end

  it "saves even when an unrelated rule no longer holds on the stored row" do
    employee.update_column(:email, "not-an-email")

    expect(mark.call).to be(true)
  end

  shared_examples "a refused leaving" do |field, message|
    it "returns the #{field} error and keeps the employee active", :aggregate_failures do
      expect(marking.call).to be(false)
      expect(marking.employee.errors.to_hash).to eq(field => [ message ])
      expect(Employee.find(employee.id)).to have_attributes(status: "active", left_on: nil)
    end
  end

  context "without a date" do
    let(:marking) { mark(left_on: "") }

    it_behaves_like "a refused leaving", :left_on, "can't be blank"
  end

  context "when the date is before the hire date" do
    let(:marking) { mark(left_on: "2024-02-29") }

    it_behaves_like "a refused leaving", :left_on, "must be on or after the hire date (1 March 2024)"
  end

  context "when the date is in the future" do
    let(:marking) { mark(left_on: Date.current.tomorrow.iso8601) }

    it_behaves_like "a refused leaving", :left_on, "can't be in the future"
  end

  context "when the date is before the latest salary change" do
    before { create(:salary_change, employee:, amount: "55000.00", effective_on: Date.new(2025, 4, 1)) }

    let(:marking) { mark(left_on: "2025-03-31") }

    it_behaves_like "a refused leaving", :left_on, "must be on or after the latest salary change (1 April 2025)"
  end

  context "when the employee has already left" do
    let(:employee) { create(:employee, :left, hire_date: Date.new(2024, 3, 1), left_on: Date.new(2025, 1, 31)) }

    it "refuses and keeps the first leaving date", :aggregate_failures do
      marking = mark

      expect(marking.call).to be(false)
      expect(marking.employee.errors.to_hash).to eq(base: [ "This employee has already left" ])
      expect(employee.reload.left_on).to eq(Date.new(2025, 1, 31))
    end
  end

  it "reads the employee under a lock, so an outdated copy still sees that they left", :aggregate_failures do
    outdated = Employee.find(employee.id)
    employee.update!(status: "left", left_on: Date.new(2025, 1, 31))

    expect(mark(on: outdated).call).to be(false)
    expect(employee.reload.left_on).to eq(Date.new(2025, 1, 31))
  end
end
