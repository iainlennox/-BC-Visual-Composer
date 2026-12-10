/// <summary>
/// Warns on the customer card when a customer has unreleased credit holds.
/// </summary>
pageextension 50100 "Credit Hold Customer Card" extends "Customer Card"
{
    trigger OnAfterGetCurrRecord()
    var
        HoldEntry: Record "Credit Hold Entry";
        OnHoldMsg: Label 'This customer has %1 document(s) on credit hold.', Comment = '%1 = count';
    begin
        HoldEntry.SetRange("Customer No.", Rec."No.");
        HoldEntry.SetRange(Released, false);
        if not HoldEntry.IsEmpty() then
            Message(OnHoldMsg, HoldEntry.Count());
    end;
}
